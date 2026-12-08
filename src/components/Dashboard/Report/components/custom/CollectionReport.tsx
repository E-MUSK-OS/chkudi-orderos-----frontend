"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { format } from "date-fns";
import ExcelJS from "exceljs";
import { toast } from "sonner";
import DateRangePicker from "@/components/ui/DateRangePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { reportService } from "../../services/report.service";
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

export default function CollectionReport() {
  const [partyOptions, setPartyOptions] = useState<string[]>([]);
  const [party, setParty] = useState("All");
  const [voucherType, setVoucherType] = useState("All");
  const [startDate, setStartDate] = useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [endDate, setEndDate] = useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [searched, setSearched] = useState(false);
  const [exportBarOpen, setExportBarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [totalRow, setTotalRow] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    reportService
      .getCustomReport({ reportKey: "collection" })
      .then((data) => {
        setPartyOptions(data.partyOptions || []);
      })
      .catch(() => {});
  }, []);

  const handleSearch = async () => {
    try {
      setLoading(true);
      const data = await reportService.getCustomReport({
        reportKey: "collection",
        party,
        voucherType,
        startDate,
        endDate,
      });
      if (data.partyOptions) setPartyOptions(data.partyOptions);
      setRows(data.rows || []);
      setTotalRow(data.totalRow || null);
      setSearched(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Collection report");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    const today = format(new Date(), "yyyy-MM-dd");
    setParty("All");
    setVoucherType("All");
    setStartDate(today);
    setEndDate(today);
    setSearched(false);
    setExportBarOpen(false);
    setRows([]);
    setTotalRow(null);
  };

  const handleExportExcel = async () => {
    if (!searched || rows.length === 0) {
      toast.info("No collection records to export.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Collection");
      const headers = [
        "Date.",
        "Mode.",
        "Voucher No.",
        "Book.",
        "Party Name.",
        "Type.",
        "Narration.",
        "Amount.",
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
          horizontal: colNumber === 8 ? "right" : "left",
        };
      });

      rows.forEach((r) => {
        const row = ws.addRow([
          r.date ? fmtDate(r.date) : "",
          r.mode || "",
          r.voucherNo || "",
          r.book || "",
          r.partyName || "",
          r.entryType || "",
          r.narration === "-" ? "" : r.narration || "",
          Number(r.amount || 0),
        ]);
        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE2E8F0" } },
            bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            left: { style: "thin", color: { argb: "FFE2E8F0" } },
            right: { style: "thin", color: { argb: "FFE2E8F0" } },
          };
          if (colNumber === 8) {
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
          "",
          "",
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
          if (colNumber === 8) {
            cell.numFmt = currencyFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          }
        });
      }

      const widths = [14, 10, 14, 22, 28, 16, 26, 16];
      ws.columns.forEach((col, i) => {
        col.width = widths[i] || 15;
      });

      await downloadExcelWorkbook(
        wb,
        `collection-${format(new Date(), "yyyy-MM-dd")}.xlsx`,
        "Exported Collection Excel."
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Collection Excel");
    }
  };

  const handleExportPdf = () => {
    if (!searched || rows.length === 0) {
      toast.info("No collection records to export.");
      return;
    }
    const companyName = getCompanyNameFromStorage();
    const bodyRows = rows
      .map(
        (r, idx) => `<tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td style="white-space:nowrap;">${r.date ? escapeHtml(fmtDate(r.date)) : "-"}</td>
          <td>${escapeHtml(r.mode || "")}</td>
          <td>${escapeHtml(r.voucherNo || "")}</td>
          <td>${escapeHtml(r.book || "")}</td>
          <td>${escapeHtml(r.partyName || "")}</td>
          <td>${escapeHtml(r.entryType || "")}</td>
          <td>${escapeHtml(r.narration || "-")}</td>
          <td class="num">&#8377;${fmtIndianNumber(r.amount || 0)}</td>
        </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>COLLECTION</title>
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
  </style>
</head>
<body>
  <div class="hdr-center">COLLECTION</div>
  <div class="hdr-meta">
    <div class="comp">${escapeHtml(companyName)}</div>
    <div>Date. ${escapeHtml(format(new Date(), "dd-MM-yyyy"))}</div>
  </div>
  <table>
    <thead>
 <tr>
 <th style="text-align:center;width:30px;">Sr.</th>
 <th>Date</th>
 <th>Mode</th>
 <th>Voucher No</th>
 <th>Book</th>
 <th>Party Name</th>
 <th>Type</th>
 <th>Narration</th>
 <th class="num">Amount</th>
 </tr>
 </thead>
    <tbody>
      ${bodyRows}
      <tr class="total-row">
        <td colspan="8">Total. ${totalRow?.count || rows.length}</td>
        <td class="num">&#8377;${fmtIndianNumber(totalRow?.totalAmount || 0)}</td>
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
        {/* Collection Filter Bar */}
        <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] flex flex-col gap-3">
          <div className="font-bold text-sm text-[#0A0E1A] dark:text-white">
            Collection
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Party
                </span>
                <ThemeSelectDropdown
                  value={party}
                  onChange={setParty}
                  options={[
                    { value: "All", label: "All" },
                    ...partyOptions.map((p) => ({
                      value: p,
                      label: p,
                    })),
                  ]}
                  placeholder="All"
                  searchable
                  searchPlaceholder="Search party..."
                  className="w-auto min-w-[180px] max-w-[260px]"
                  buttonClassName="w-full justify-between gap-2 h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] whitespace-nowrap"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Voucher Type
                </span>
                <ThemeSelectDropdown
                  value={voucherType}
                  onChange={setVoucherType}
                  options={[
                    { value: "All", label: "All" },
                    { value: "Receipt", label: "Receipt" },
                    { value: "Advance Receipt", label: "Advance Receipt" },
                    { value: "Bank", label: "Bank" },
                    { value: "Cash", label: "Cash" },
                  ]}
                  placeholder="All"
                  className="w-auto min-w-[140px]"
                  buttonClassName="w-full justify-between gap-2 h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] whitespace-nowrap"
                />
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
                onClick={handleReset}
                disabled={loading}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer disabled:opacity-50 transition"
              >
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={handleSearch}
                disabled={loading}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <span>{loading ? "Searching..." : "Search"}</span>
              </button>

              <button
                type="button"
                onClick={() => setExportBarOpen((prev) => !prev)}
                disabled={!searched || rows.length === 0}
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

        {/* Collection Body */}
        <div className="p-4 flex-1 flex flex-col">
          {!searched ? (
            <div className="flex-1 flex items-center justify-center p-10 text-center">
              <p className="text-xs sm:text-sm text-slate-400">
                Select filters and click &quot;Search&quot; to view report
              </p>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-10 text-center">
              <p className="text-xs sm:text-sm text-slate-400">No data found</p>
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] flex-1">
              <table className="w-full text-left border-collapse min-w-[920px] font-sans">
                <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
 <th className="py-2.5 sm:py-3 px-3 text-left w-12">No.</th>
 <th className="py-2.5 sm:py-3 px-3 whitespace-nowrap text-left">Date.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Mode.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Voucher No.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Book.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Party Name.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Type.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Narration.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Amount.</th>
 </tr>
 </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                  {rows.map((r, idx) => (
                    <tr
                      key={idx}
                      className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]"
                    >
                      <td className="py-2.5 px-3 text-left font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap text-[#0A0E1A] dark:text-white text-left">
                        {r.date ? fmtDate(r.date) : "-"}
                      </td>
                      <td className="py-2.5 px-3 text-[#0A0E1A] dark:text-white text-left">
                        {r.mode || "-"}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#0A0E1A] dark:text-white text-left">
                        {r.voucherNo || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 text-left">
                        {r.book || "-"}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#0A0E1A] dark:text-white text-left">
                        {r.partyName || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 text-left">
                        {r.entryType || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 dark:text-slate-300 max-w-[240px] truncate text-left">
                        {r.narration || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        {fmtMoney(r.amount || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {totalRow && rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-[#F5E6BE] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                      <td colSpan={8} className="py-3 sm:py-3.5.5 px-3 text-[#0A0E1A] dark:text-white">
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
        open={exportBarOpen && searched && rows.length > 0}
        rowCount={rows.length}
        onClose={() => setExportBarOpen(false)}
        onExportExcel={handleExportExcel}
        onExportPdf={handleExportPdf}
      />
    </>
  );
}
