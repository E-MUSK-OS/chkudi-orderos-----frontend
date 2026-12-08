"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { format } from "date-fns";
import ExcelJS from "exceljs";
import { toast } from "sonner";
import DatePicker from "@/components/ui/DatePicker";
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

interface BalanceReportProps {
  reportKey: "account-payable" | "account-receivable";
}

export default function BalanceReport({ reportKey }: BalanceReportProps) {
  const title =
    reportKey === "account-receivable" ? "Account Receivable" : "Account Payable";
  const defaultGroup =
    reportKey === "account-receivable" ? "Sundry Debtors" : "Sundry Creditors";

  const [asOnDate, setAsOnDate] = useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [allCompanies, setAllCompanies] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [exportBarOpen, setExportBarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [totalRow, setTotalRow] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    setGenerated(false);
    setExportBarOpen(false);
    setRows([]);
    setTotalRow(null);
  }, [reportKey]);

  const handleGenerate = async () => {
    try {
      setLoading(true);
      const data = await reportService.getCustomReport({
        reportKey,
        asOnDate,
        allCompanies,
      });
      setRows(data.rows || []);
      setTotalRow(data.totalRow || null);
      setGenerated(true);
    } catch (err: any) {
      toast.error(err?.message || `Failed to generate ${title}`);
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    if (!generated || rows.length === 0) {
      toast.info(`Generate ${title} report first.`);
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet(title);
      const headers = ["Party Name.", "Account Group.", "Contact No.", "Amount."];
      const currencyFmt = '"₹"#,##,##0.00';

      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true, size: 11, color: { argb: "FF0F172A" } };
      headerRow.height = 24;
      headerRow.eachCell((cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFBFDBFE" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF94A3B8" } },
          bottom: { style: "thin", color: { argb: "FF64748B" } },
          left: { style: "thin", color: { argb: "FFCBD5E1" } },
          right: { style: "thin", color: { argb: "FFCBD5E1" } },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 4 ? "right" : "left",
        };
      });

      rows.forEach((r) => {
        const contact = r.contactNo === "-" ? "" : r.contactNo || "";
        const row = ws.addRow([
          r.partyName || "",
          r.accountGroup || defaultGroup,
          contact,
          Number(r.amount || 0),
        ]);
        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE2E8F0" } },
            bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            left: { style: "thin", color: { argb: "FFE2E8F0" } },
            right: { style: "thin", color: { argb: "FFE2E8F0" } },
          };
          if (colNumber === 4) {
            cell.numFmt = currencyFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      if (totalRow) {
        const tRow = ws.addRow([
          `Total. ${totalRow.count || rows.length}`,
          "",
          "",
          Number(totalRow.totalAmount || 0),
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
          if (colNumber === 4) {
            cell.numFmt = currencyFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          }
        });
      }

      const widths = [44, 28, 16, 18];
      ws.columns.forEach((col, i) => {
        col.width = widths[i] || 16;
      });

      await downloadExcelWorkbook(
        wb,
        `${reportKey}-${asOnDate || format(new Date(), "yyyy-MM-dd")}.xlsx`,
        `Exported ${title} Excel.`
      );
    } catch (err: any) {
      toast.error(err?.message || `Failed to export ${title}`);
    }
  };

  const handleExportPdf = () => {
    if (!generated || rows.length === 0) {
      toast.info(`Generate ${title} report first.`);
      return;
    }
    const companyName = getCompanyNameFromStorage();
    const bodyRows = rows
      .map(
        (r, idx) => `<tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td>${escapeHtml(r.partyName || "")}</td>
          <td>${escapeHtml(r.accountGroup || defaultGroup)}</td>
          <td>${escapeHtml(r.contactNo || "-")}</td>
          <td class="num">&#8377;${fmtIndianNumber(r.amount || 0)}</td>
        </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title.toUpperCase())}</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 14mm 12mm; color: #111827; font-size: 9px; background: #fff; }
    .hdr-center { text-align: center; font-size: 13px; font-weight: 800; letter-spacing: 0.4px; margin-bottom: 10px; }
    .hdr-meta { display: flex; justify-content: space-between; align-items: center; padding-bottom: 6px; margin-bottom: 10px; border-bottom: 1px solid #cbd5e1; }
    .comp { font-size: 12px; font-weight: 800; color: #111827; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 5px 6px; vertical-align: middle; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; font-size: 8.5px; color: #334155; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; }
    th.num, td.num { text-align: right; white-space: nowrap; }
    .total-row td { font-weight: 700; border-top: 1.5px solid #94a3b8; border-bottom: 1.5px solid #94a3b8; background: #f8fafc; }
    .sig-wrap { margin-top: 28px; display: flex; justify-content: flex-end; }
    .sig-box { display: inline-block; text-align: right; min-width: 120px; }
    .sig-watermark { font-size: 9px; font-style: italic; color: #cbd5e1; margin-bottom: 3px; text-align: center; }
    .sig-line { width: 100%; border-top: 1px solid #cbd5e1; margin-bottom: 4px; }
    .sig-company { font-size: 9px; font-weight: 700; color: #1e293b; }
    .sig-label { font-size: 7.5px; color: #94a3b8; margin-top: 2px; }
    .footer-note { margin-top: 18px; padding-top: 8px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 8px; color: #64748b; }
  </style>
</head>
<body>
  <div class="hdr-center">${escapeHtml(title.toUpperCase())}</div>
  <div class="hdr-meta">
    <div class="comp">${escapeHtml(companyName)}</div>
    <div>Date. ${escapeHtml(format(new Date(), "dd-MM-yyyy"))}</div>
  </div>
  <table>
    <thead>
 <tr>
 <th style="text-align:center;width:36px;">Sr.</th>
 <th>Party Name</th>
 <th>Account Group</th>
 <th>Contact No.</th>
 <th class="num">Amount</th>
 </tr>
 </thead>
    <tbody>
      ${bodyRows}
      <tr class="total-row">
        <td colspan="4">Total. ${totalRow?.count || rows.length}</td>
        <td class="num">&#8377;${fmtIndianNumber(totalRow?.totalAmount || 0)}</td>
      </tr>
    </tbody>
  </table>
  <div class="sig-wrap">
    <div class="sig-box">
      <div class="sig-watermark">signature</div>
      <div class="sig-line"></div>
      <div class="sig-company">For ${escapeHtml(companyName)}</div>
      <div class="sig-label">AUTHORIZED SIGNATORY</div>
    </div>
  </div>
  <div class="footer-note">Thank you for your business!</div>
</body>
</html>`;

    printHtmlViaIframe(html);
  };

  return (
    <>
      <div className="flex-1 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] flex flex-col overflow-hidden">
        {/* Filter Bar */}
        <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] flex flex-col gap-3">
          <div className="font-bold text-sm text-[#0A0E1A] dark:text-white">
            {title}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  As on Date
                </span>
                <DatePicker
                  value={parseFilterDate(asOnDate)}
                  onChange={(d) => setAsOnDate(d ? format(d, "yyyy-MM-dd") : "")}
                />
              </div>

              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A0E1A] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allCompanies}
                  onChange={(e) => setAllCompanies(e.target.checked)}
                  className="rounded border-slate-300 text-[#E8C16D] focus:ring-0"
                />
                <span>All Companies</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <span>{loading ? "Generating..." : "Generate Report"}</span>
              </button>

              <button
                type="button"
                onClick={() => setExportBarOpen((prev) => !prev)}
                disabled={!generated || rows.length === 0}
                className={`inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border text-xs font-bold disabled:opacity-45 cursor-pointer transition ${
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

        {/* Table */}
        <div className="p-4 flex-1 flex flex-col">
          {!generated ? (
            <div className="flex-1 flex items-center justify-center p-10 text-center">
              <p className="text-xs sm:text-sm text-slate-400">
                Select As on Date and click{" "}
                <span className="font-semibold text-[#B88728] dark:text-[#E8C16D]">
                  &quot;Generate Report&quot;
                </span>{" "}
                to view data
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] flex-1">
              <table className="w-full text-left border-collapse min-w-[720px] font-sans">
                <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
 <th className="py-2.5 sm:py-3 px-3 text-left w-12">No.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Party Name.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Account Group.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Contact No.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Amount.</th>
 </tr>
 </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-16 text-center text-slate-400">
                        No {title.toLowerCase()} records found.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]"
                      >
                        <td className="py-2.5 px-3 text-left font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[#0A0E1A] dark:text-white text-left">
                          {r.partyName}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 text-left">
                          {r.accountGroup || defaultGroup}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-300 text-left">
                          {r.contactNo || "-"}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                          {fmtMoney(r.amount || 0)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {totalRow && rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-[#F5E6BE] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                      <td colSpan={4} className="py-3 sm:py-3.5.5 px-3 text-[#0A0E1A] dark:text-white">
                        Total. {totalRow.count || rows.length}
                      </td>
                      <td className="py-3 sm:py-3.5.5 px-3 text-left font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                        <span className="text-slate-600 dark:text-slate-400 mr-1.5 font-semibold">
                          Sum.
                        </span>
                        {fmtIndianNumber(totalRow.totalAmount || 0)}
                      </td>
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
