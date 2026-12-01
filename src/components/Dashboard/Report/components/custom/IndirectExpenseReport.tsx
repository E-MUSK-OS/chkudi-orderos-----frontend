"use client";

import React, { useState } from "react";
import { Download } from "lucide-react";
import { format } from "date-fns";
import ExcelJS from "exceljs";
import { toast } from "sonner";
import DateRangePicker from "@/components/ui/DateRangePicker";
import { reportService } from "../../services/report.service";
import ReportExportBar from "../shared/ReportExportBar";
import {
  downloadExcelWorkbook,
  escapeHtml,
  fmtIndianNumber,
  fmtMoney,
  getCompanyNameFromStorage,
  parseFilterDate,
  printHtmlViaIframe,
} from "../shared/reportFormatters";

export default function IndirectExpenseReport() {
  const [startDate, setStartDate] = useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [endDate, setEndDate] = useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [inHouse, setInHouse] = useState(true);
  const [jobWork, setJobWork] = useState(true);
  const [purchase, setPurchase] = useState(true);
  const [generated, setGenerated] = useState(false);
  const [exportBarOpen, setExportBarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [totalRow, setTotalRow] = useState<Record<string, any> | null>(null);

  const handleGenerate = async () => {
    try {
      setLoading(true);
      const data = await reportService.getCustomReport({
        reportKey: "indirect-expense",
        startDate,
        endDate,
        inHouse,
        jobWork,
        purchase,
      });
      setRows(data.rows || []);
      setTotalRow(data.totalRow || null);
      setGenerated(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Indirect Expense report");
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    if (!generated || rows.length === 0) {
      toast.info("Generate an Indirect Expense report first.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Indirect Expense");
      const headers = [
        "Month",
        "Total Expense",
        "Total Stock",
        "Per Pcs Expense",
        "In-House Pcs",
        "In-House Exp.",
        "Job Work Pcs",
        "Job Work Exp.",
        "Purchase Pcs",
        "Purchase Exp.",
      ];
      const currencyFmt = '"₹"#,##,##0.00';

      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true, size: 11, color: { argb: "FF0F172A" } };
      headerRow.height = 22;
      headerRow.eachCell((cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF93C5FD" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF64748B" } },
          bottom: { style: "thin", color: { argb: "FF64748B" } },
          left: { style: "thin", color: { argb: "FFCBD5E1" } },
          right: { style: "thin", color: { argb: "FFCBD5E1" } },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 1 ? "left" : "right",
        };
      });

      let sumExpense = 0;
      let sumStock = 0;
      let sumInHouse = 0;
      let sumJobWork = 0;
      let sumPurchase = 0;

      rows.forEach((r) => {
        const exp = Number(r.totalExpense || 0);
        const stk = Number(r.totalStock || 0);
        const inH = Number(r.inHouseQty || 0);
        const jw = Number(r.jobWorkQty || 0);
        const pur = Number(r.purchaseQty || 0);
        sumExpense += exp;
        sumStock += stk;
        sumInHouse += inH;
        sumJobWork += jw;
        sumPurchase += pur;

        const row = ws.addRow([
          r.month || "",
          exp,
          stk,
          Number(r.perPcsExpense || 0),
          inH,
          Number(r.inHouseRate || 0),
          jw,
          Number(r.jobWorkRate || 0),
          pur,
          Number(r.purchaseRate || 0),
        ]);
        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE2E8F0" } },
            bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            left: { style: "thin", color: { argb: "FFE2E8F0" } },
            right: { style: "thin", color: { argb: "FFE2E8F0" } },
          };
          if ([2, 4, 6, 8, 10].includes(colNumber)) {
            cell.numFmt = currencyFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else if (colNumber === 1) {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "right" };
          }
        });
      });

      const tRow = ws.addRow([
        "TOTAL",
        Math.round(sumExpense * 100) / 100,
        sumStock,
        "",
        sumInHouse,
        "",
        sumJobWork,
        "",
        sumPurchase,
        "",
      ]);
      tRow.font = { bold: true, size: 11 };
      tRow.eachCell((cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD1D5DB" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF4B5563" } },
          bottom: { style: "double", color: { argb: "FF1F2937" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };
        if (colNumber === 2) {
          cell.numFmt = "0.00";
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else if (colNumber === 1) {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "right" };
        }
      });

      const widths = [12, 16, 12, 16, 14, 15, 14, 15, 14, 15];
      ws.columns.forEach((col, i) => {
        col.width = widths[i] || 14;
      });

      await downloadExcelWorkbook(
        wb,
        `indirect-expense-${format(new Date(), "yyyy-MM-dd")}.xlsx`,
        "Exported Indirect Expense Excel."
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Indirect Expense Excel");
    }
  };

  const handleExportPdf = () => {
    if (!generated || rows.length === 0) {
      toast.info("Generate an Indirect Expense report first.");
      return;
    }
    const companyName = getCompanyNameFromStorage();

    let sumExpense = 0;
    let sumStock = 0;
    let sumInHouse = 0;
    let sumJobWork = 0;
    let sumPurchase = 0;
    rows.forEach((r) => {
      sumExpense += Number(r.totalExpense || 0);
      sumStock += Number(r.totalStock || 0);
      sumInHouse += Number(r.inHouseQty || 0);
      sumJobWork += Number(r.jobWorkQty || 0);
      sumPurchase += Number(r.purchaseQty || 0);
    });
    const overallPerPcs = sumStock > 0 ? sumExpense / sumStock : 0;

    const renderSourceCell = (qty: number, rate: number, isTotal = false) =>
      qty > 0
        ? `<div><b>&#8377; ${fmtIndianNumber(rate)}</b></div><div style="font-size:7.5px;color:#64748b;${
            isTotal ? "font-weight:400;" : ""
          }">${qty} Pcs</div>`
        : "-";

    const bodyRows = rows
      .map(
        (r, idx) => `<tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td>${escapeHtml(r.month || "")}</td>
          <td class="num">&#8377; ${fmtIndianNumber(r.totalExpense || 0)}</td>
          <td class="num">${Number(r.totalStock || 0)} Pcs</td>
          <td class="num">&#8377; ${fmtIndianNumber(r.perPcsExpense || 0)}</td>
          <td class="num">${renderSourceCell(r.inHouseQty || 0, r.inHouseRate || 0)}</td>
          <td class="num">${renderSourceCell(r.jobWorkQty || 0, r.jobWorkRate || 0)}</td>
          <td class="num">${renderSourceCell(r.purchaseQty || 0, r.purchaseRate || 0)}</td>
        </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>INDIRECT EXPENSE SUMMARY</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 14mm 12mm; color: #111827; font-size: 9px; background: #fff; }
    .hdr-center { text-align: center; font-size: 13px; font-weight: 800; letter-spacing: 0.4px; margin-bottom: 10px; }
    .hdr-meta { display: flex; justify-content: space-between; align-items: center; padding-bottom: 6px; margin-bottom: 10px; border-bottom: 1px solid #cbd5e1; }
    .comp { font-size: 12px; font-weight: 800; color: #111827; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 6px 6px; vertical-align: middle; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; font-size: 8.5px; color: #334155; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; }
    th.num, td.num { text-align: right; white-space: nowrap; }
    .total-row td { font-weight: 700; border-top: 1.5px solid #94a3b8; border-bottom: 1.5px solid #94a3b8; background: #f8fafc; }
  </style>
</head>
<body>
  <div class="hdr-center">INDIRECT EXPENSE SUMMARY</div>
  <div class="hdr-meta">
    <div class="comp">${escapeHtml(companyName)}</div>
    <div>Date. ${escapeHtml(format(new Date(), "dd-MM-yyyy"))}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="text-align:center;width:30px;">Sr.</th>
        <th>Month</th>
        <th class="num">Total Expense</th>
        <th class="num">Total Stock</th>
        <th class="num">Per Pcs Expense</th>
        <th class="num">In-House</th>
        <th class="num">Job Work</th>
        <th class="num">Purchase</th>
      </tr>
    </thead>
    <tbody>
      ${bodyRows}
      <tr class="total-row">
        <td></td>
        <td>Total</td>
        <td class="num">&#8377; ${fmtIndianNumber(sumExpense)}</td>
        <td class="num">${sumStock} Pcs</td>
        <td class="num">&#8377; ${fmtIndianNumber(overallPerPcs)}</td>
        <td class="num">${renderSourceCell(sumInHouse, overallPerPcs, true)}</td>
        <td class="num">${renderSourceCell(sumJobWork, overallPerPcs, true)}</td>
        <td class="num">${renderSourceCell(sumPurchase, overallPerPcs, true)}</td>
      </tr>
    </tbody>
  </table>
  <div style="margin-top:26px;display:flex;justify-content:flex-end;">
    <div style="display:inline-block;text-align:right;min-width:120px;">
      <div style="font-size:9px;font-style:italic;color:#cbd5e1;margin-bottom:3px;text-align:center;">signature</div>
      <div style="width:100%;border-top:1px solid #cbd5e1;margin-bottom:4px;"></div>
      <div style="font-size:9px;font-weight:700;color:#1e293b;">For ${escapeHtml(companyName)}</div>
      <div style="font-size:7.5px;color:#94a3b8;margin-top:2px;">AUTHORIZED SIGNATORY</div>
    </div>
  </div>
  <div style="margin-top:16px;padding-top:8px;border-top:1px solid #e2e8f0;text-align:center;font-size:8px;color:#64748b;">Thank you for your business!</div>
</body>
</html>`;

    printHtmlViaIframe(html);
  };

  return (
    <>
      <div className="flex-1 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] flex flex-col overflow-hidden">
        {/* Indirect Expense Filter Bar */}
        <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] flex flex-col gap-3">
          <div className="font-bold text-sm text-[#0A0E1A] dark:text-white">
            Indirect Expense ( Monthly )
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <DateRangePicker
                from={parseFilterDate(startDate)}
                to={parseFilterDate(endDate)}
                onChange={(range) => {
                  setStartDate(
                    range.from ? format(range.from, "yyyy-MM-dd") : ""
                  );
                  setEndDate(range.to ? format(range.to, "yyyy-MM-dd") : "");
                }}
                className="w-full sm:w-auto max-w-full min-w-0"
                triggerClassName="w-full sm:w-auto min-w-0 max-w-full"
              />

              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A0E1A] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inHouse}
                  onChange={(e) => setInHouse(e.target.checked)}
                  className="rounded border-slate-300 text-[#E8C16D] focus:ring-0"
                />
                <span>In-House</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A0E1A] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={jobWork}
                  onChange={(e) => setJobWork(e.target.checked)}
                  className="rounded border-slate-300 text-[#E8C16D] focus:ring-0"
                />
                <span>Job Work</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A0E1A] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={purchase}
                  onChange={(e) => setPurchase(e.target.checked)}
                  className="rounded border-slate-300 text-[#E8C16D] focus:ring-0"
                />
                <span>Purchase</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <span>{loading ? "Generating..." : "Generate Report"}</span>
              </button>

              <button
                type="button"
                onClick={() => setExportBarOpen((prev) => !prev)}
                disabled={!generated || rows.length === 0}
                className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-bold disabled:opacity-45 cursor-pointer transition ${
                  exportBarOpen
                    ? "border-[#E8C16D] bg-[#FEFAEE] dark:bg-[#E8C16D]/10 text-[#6A4D1D] dark:text-[#E8C16D]"
                    : "border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D]"
                }`}
              >
                <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Download</span>
              </button>
            </div>
          </div>
        </div>

        {/* Indirect Expense Body */}
        <div className="p-4 flex-1 flex flex-col">
          {!generated ? (
            <div className="flex-1 flex items-center justify-center p-10 text-center">
              <p className="text-xs sm:text-sm text-slate-400">
                Select a date range, then click &quot;Generate Report&quot; to
                view data
              </p>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-10 text-center">
              <p className="text-xs sm:text-sm text-slate-400">No data found</p>
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] flex-1">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                    <th className="py-2.5 px-3 text-center w-12">No.</th>
                    <th className="py-2.5 px-3">Month</th>
                    <th className="py-2.5 px-3 text-right">Total Expense</th>
                    <th className="py-2.5 px-3 text-right">Total Stock</th>
                    <th className="py-2.5 px-3 text-right">Per Pcs Expense</th>
                    <th className="py-2.5 px-3 text-right">In-House</th>
                    <th className="py-2.5 px-3 text-right">Job Work</th>
                    <th className="py-2.5 px-3 text-right">Purchase</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                  {rows.map((r, idx) => (
                    <tr
                      key={r.monthKey || idx}
                      className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]"
                    >
                      <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        {r.month}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        {fmtMoney(r.totalExpense || 0)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {Number(r.totalStock || 0)} Pcs
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {fmtMoney(r.perPcsExpense || 0)}
                      </td>
                      {[
                        { qty: r.inHouseQty, rate: r.inHouseRate },
                        { qty: r.jobWorkQty, rate: r.jobWorkRate },
                        { qty: r.purchaseQty, rate: r.purchaseRate },
                      ].map((src, sIdx) => (
                        <td
                          key={sIdx}
                          className="py-2.5 px-3 text-right font-mono whitespace-nowrap"
                        >
                          {src.qty > 0 ? (
                            <div className="flex flex-col items-end leading-tight">
                              <span className="font-bold text-[#0A0E1A] dark:text-white">
                                {fmtMoney(src.rate || 0)}
                              </span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                {src.qty} Pcs
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                {totalRow && rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                      <td colSpan={2} className="py-2.5 px-3 text-[#0A0E1A] dark:text-white">
                        Total. {totalRow.count || rows.length}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                        <span className="text-slate-600 dark:text-slate-400 mr-1.5 font-semibold">
                          Sum.
                        </span>
                        {fmtIndianNumber(totalRow.totalExpense || 0)}
                      </td>
                      <td colSpan={5} />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>
      </div>

      <ReportExportBar
        open={exportBarOpen && generated && rows.length > 0}
        rowCount={rows.length}
        onClose={() => setExportBarOpen(false)}
        onExportExcel={handleExportExcel}
        onExportPdf={handleExportPdf}
      />
    </>
  );
}
