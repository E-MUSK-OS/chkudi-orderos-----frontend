"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { format } from "date-fns";
import ExcelJS from "exceljs";
import { toast } from "sonner";
import DateRangePicker from "@/components/ui/DateRangePicker";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import { LedgerOption, reportService } from "../../services/report.service";
import ReportExportBar from "../shared/ReportExportBar";
import {
  downloadExcelWorkbook,
  escapeHtml,
  fmtDate,
  fmtIndianNumber,
  fmtMoney,
  getCompanyNameFromStorage,
  parseFilterDate,
  printHtmlViaIframe,
} from "../shared/reportFormatters";

export default function LedgerBookReport() {
  const [ledgerOptions, setLedgerOptions] = useState<LedgerOption[]>([]);
  const [ledgerKey, setLedgerKey] = useState("");
  const [taxInvoice, setTaxInvoice] = useState(true);
  const [retailInvoice, setRetailInvoice] = useState(true);
  const [allCompanies, setAllCompanies] = useState(false);
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    return `${fyStartYear}-04-01`;
  });
  const [endDate, setEndDate] = useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [accountInfo, setAccountInfo] = useState<{
    accountName: string;
    accountCode: string;
    ledgerType: string;
    openingBalanceText: string;
  } | null>(null);
  const [generated, setGenerated] = useState(false);
  const [exportBarOpen, setExportBarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [totalRow, setTotalRow] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    reportService
      .getCustomReport({ reportKey: "ledger-book" })
      .then((data) => {
        setLedgerOptions(data.ledgerOptions || []);
      })
      .catch(() => {});
  }, []);

  const ledgerDropdownOptions: ThemeSelectOption[] = useMemo(
    () =>
      ledgerOptions.map((l) => ({
        value: l.value,
        label: l.label,
      })),
    [ledgerOptions]
  );

  const handleGenerate = async () => {
    if (!ledgerKey) {
      toast.info("Please select a Ledger first.");
      return;
    }
    try {
      setLoading(true);
      const data = await reportService.getCustomReport({
        reportKey: "ledger-book",
        ledgerKey,
        taxInvoice,
        retailInvoice,
        allCompanies,
        startDate,
        endDate,
      });
      if (data.ledgerOptions) setLedgerOptions(data.ledgerOptions);
      setAccountInfo(data.accountInfo || null);
      setRows(data.rows || []);
      setTotalRow(data.totalRow || null);
      setGenerated(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate Ledger Book");
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    if (!generated || rows.length === 0) {
      toast.info("Generate a Ledger Book report first.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Ledger Book");
      const headers = [
        "Date.",
        "Description.",
        "Reference No.",
        "Ref No.",
        "Credit.",
        "Debit.",
        "Balance.",
        "Remark.",
      ];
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
          horizontal: colNumber >= 5 && colNumber <= 7 ? "right" : "left",
        };
      });

      rows.forEach((r) => {
        const balNum =
          Number(
            String(r.balanceText || "0").replace(/[^0-9.-]/g, "")
          ) || 0;
        const row = ws.addRow([
          r.date ? fmtDate(r.date) : "",
          r.description || "-",
          r.referenceNo === "-" ? "" : r.referenceNo || "",
          r.refNo || "",
          Number(r.credit || 0),
          Number(r.debit || 0),
          balNum,
          r.remark === "-" ? "" : r.remark || "",
        ]);
        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE2E8F0" } },
            bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            left: { style: "thin", color: { argb: "FFE2E8F0" } },
            right: { style: "thin", color: { argb: "FFE2E8F0" } },
          };
          if (colNumber >= 5 && colNumber <= 7) {
            cell.numFmt = currencyFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      if (totalRow) {
        const tRow = ws.addRow([
          "TOTAL",
          "",
          "",
          "",
          Number(totalRow.totalCredit || 0),
          Number(totalRow.totalDebit || 0),
          "",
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
          if (colNumber === 5 || colNumber === 6) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
          }
        });
      }

      const widths = [14, 34, 16, 12, 15, 15, 16, 20];
      ws.columns.forEach((col, i) => {
        col.width = widths[i] || 15;
      });

      await downloadExcelWorkbook(
        wb,
        `ledger-book-${(accountInfo?.accountName || "report").replace(/\s+/g, "_")}-${format(
          new Date(),
          "yyyy-MM-dd"
        )}.xlsx`,
        "Exported Ledger Book Excel."
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Ledger Book");
    }
  };

  const handleExportPdf = () => {
    if (!generated || rows.length === 0) {
      toast.info("Generate a Ledger Book report first.");
      return;
    }
    const companyName = getCompanyNameFromStorage();
    const bodyRows = rows
      .map(
        (r, idx) => `<tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td style="white-space:nowrap;">${r.date ? escapeHtml(fmtDate(r.date)) : "-"}</td>
          <td>${escapeHtml(r.description || "-")}</td>
          <td>${escapeHtml(r.referenceNo || "-")}</td>
          <td>${escapeHtml(r.refNo || "")}</td>
          <td class="num">&#8377;${fmtIndianNumber(r.debit || 0)}</td>
          <td class="num">&#8377;${fmtIndianNumber(r.credit || 0)}</td>
          <td class="num">${escapeHtml(r.balanceText || "")}</td>
          <td>${escapeHtml(r.remark === "-" ? "" : r.remark || "")}</td>
        </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>LEDGER BOOK</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 14mm 12mm; color: #111827; font-size: 9px; background: #fff; }
    .hdr-center { text-align: center; font-size: 13px; font-weight: 800; letter-spacing: 0.4px; margin-bottom: 10px; }
    .hdr-meta { display: flex; justify-content: space-between; align-items: center; padding-bottom: 6px; margin-bottom: 10px; border-bottom: 1px solid #cbd5e1; }
    .comp { font-size: 12px; font-weight: 800; color: #111827; }
    .acc-box { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; border: 1px solid #e2e8f0; background: #f8fafc; border-radius: 8px; padding: 8px 12px; margin-bottom: 12px; }
    .acc-lbl { font-size: 8px; color: #64748b; }
    .acc-val { font-size: 9.5px; font-weight: 700; color: #0f172a; margin-top: 2px; }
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
  <div class="hdr-center">LEDGER BOOK</div>
  <div class="hdr-meta">
    <div class="comp">${escapeHtml(companyName)}</div>
    <div>Date. ${escapeHtml(format(new Date(), "dd-MM-yyyy"))}</div>
  </div>
  ${
    accountInfo
      ? `<div class="acc-box">
          <div><div class="acc-lbl">Account Name</div><div class="acc-val">${escapeHtml(accountInfo.accountName)}</div></div>
          <div><div class="acc-lbl">Account Code</div><div class="acc-val">${escapeHtml(accountInfo.accountCode)}</div></div>
          <div><div class="acc-lbl">Ledger Type</div><div class="acc-val">${escapeHtml(accountInfo.ledgerType)}</div></div>
          <div><div class="acc-lbl">Opening Balance</div><div class="acc-val">${escapeHtml(accountInfo.openingBalanceText)}</div></div>
        </div>`
      : ""
  }
  <table>
    <thead>
      <tr>
        <th style="text-align:center;">Sr.</th>
        <th>Date</th>
        <th>Description</th>
        <th>Reference No.</th>
        <th>Ref No.</th>
        <th class="num">Debit</th>
        <th class="num">Credit</th>
        <th class="num">Balance</th>
        <th>Remark</th>
      </tr>
    </thead>
    <tbody>
      ${bodyRows}
      <tr class="total-row">
        <td colspan="5" style="text-align:center;">Total</td>
        <td class="num">&#8377;${fmtIndianNumber(totalRow?.totalDebit || 0)}</td>
        <td class="num">&#8377;${fmtIndianNumber(totalRow?.totalCredit || 0)}</td>
        <td colspan="2"></td>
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
        {/* Ledger Filter Bar */}
        <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] flex flex-col gap-3">
          <div className="font-bold text-sm text-[#0A0E1A] dark:text-white">
            Ledger Book
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-3 min-w-0 max-w-full">
              <div className="flex items-center gap-2 min-w-0 max-w-full">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Ledger
                </span>
                <ThemeSelectDropdown
                  value={ledgerKey}
                  onChange={setLedgerKey}
                  options={ledgerDropdownOptions}
                  placeholder="Select ledger..."
                  searchable
                  searchPlaceholder="Search ledger..."
                  className="w-auto min-w-[180px] max-w-[320px]"
                  buttonClassName="w-full justify-between gap-2 h-9 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] whitespace-nowrap"
                />
              </div>

              <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
                <label className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-[#0A0E1A] dark:text-slate-200 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={taxInvoice}
                    onChange={(e) => setTaxInvoice(e.target.checked)}
                    className="rounded border-slate-300 text-[#E8C16D] focus:ring-0"
                  />
                  <span>Tax Invoice</span>
                </label>

                <label className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-[#0A0E1A] dark:text-slate-200 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={retailInvoice}
                    onChange={(e) => setRetailInvoice(e.target.checked)}
                    className="rounded border-slate-300 text-[#E8C16D] focus:ring-0"
                  />
                  <span>Retail Invoice</span>
                </label>

                <label className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-[#0A0E1A] dark:text-slate-200 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={allCompanies}
                    onChange={(e) => setAllCompanies(e.target.checked)}
                    className="rounded border-slate-300 text-[#E8C16D] focus:ring-0"
                  />
                  <span>All Companies</span>
                </label>
              </div>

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

        {/* Ledger Body */}
        <div className="p-4 flex-1 flex flex-col gap-3">
          {!generated ? (
            <div className="flex-1 flex items-center justify-center p-10 text-center">
              <p className="text-xs sm:text-sm text-slate-400">
                Select a ledger and date range, then click{" "}
                <span className="font-semibold text-[#B88728] dark:text-[#E8C16D]">
                  &quot;Generate Report&quot;
                </span>{" "}
                to view data
              </p>
            </div>
          ) : (
            <>
              {accountInfo && (
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] px-4 py-3 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Account Name.
                    </div>
                    <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                      {accountInfo.accountName}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Account Code.
                    </div>
                    <div className="font-bold font-mono text-[#0A0E1A] dark:text-white mt-0.5">
                      {accountInfo.accountCode}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Ledger Type.
                    </div>
                    <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                      {accountInfo.ledgerType}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Opening Balance.
                    </div>
                    <div className="font-bold font-mono text-[#B88728] dark:text-[#E8C16D] mt-0.5">
                      {accountInfo.openingBalanceText}
                    </div>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] flex-1">
                <table className="w-full text-left border-collapse min-w-[880px]">
                  <thead>
                    <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                      <th className="py-2.5 px-3 text-center w-12">No.</th>
                      <th className="py-2.5 px-3">Date.</th>
                      <th className="py-2.5 px-3">Description.</th>
                      <th className="py-2.5 px-3">Reference No.</th>
                      <th className="py-2.5 px-3">Ref No.</th>
                      <th className="py-2.5 px-3 text-right">Credit.</th>
                      <th className="py-2.5 px-3 text-right">Debit.</th>
                      <th className="py-2.5 px-3 text-right">Balance.</th>
                      <th className="py-2.5 px-3 min-w-[160px]">Remark.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {rows.map((r, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]"
                      >
                        <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                          {r.date ? fmtDate(r.date) : "-"}
                        </td>
                        <td className="py-2.5 px-3 text-[#0A0E1A] dark:text-white">
                          {r.description}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-300">
                          {r.referenceNo || "-"}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-300">
                          {r.refNo || ""}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap">
                          {fmtMoney(r.credit || 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap">
                          {fmtMoney(r.debit || 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                          {r.balanceText}
                        </td>
                        <td className="py-2.5 px-3 text-slate-400">
                          {r.remark || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {totalRow && (
                    <tfoot>
                      <tr className="border-t border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                        <td colSpan={5} className="py-2.5 px-3 text-[#0A0E1A] dark:text-white">
                          Total. {totalRow.count || rows.length}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                          <span className="text-slate-600 dark:text-slate-400 mr-1.5 font-semibold">
                            Sum.
                          </span>
                          {fmtIndianNumber(totalRow.totalCredit || 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                          <span className="text-slate-600 dark:text-slate-400 mr-1.5 font-semibold">
                            Sum.
                          </span>
                          {fmtIndianNumber(totalRow.totalDebit || 0)}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </>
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
