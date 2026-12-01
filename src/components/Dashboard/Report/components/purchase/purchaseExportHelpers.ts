import { format } from "date-fns";
import ExcelJS from "exceljs";
import { toast } from "sonner";
import {
  PurchaseReportPartyGroup,
  PurchaseSummaryRow,
  PurchaseSummaryTotal,
} from "../../services/report.service";
import {
  downloadExcelWorkbook,
  escapeHtml,
  fmtDate,
  fmtIndianNumber,
  fmtMoney,
  getCompanyNameFromStorage,
  printHtmlViaIframe,
} from "../shared/reportFormatters";

export function openPurchasePrintDocument(
  docTitle: string,
  tableHtml: string,
  landscape = false
) {
  const companyName = getCompanyNameFromStorage();
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 0; }
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
    body { margin: 0; padding: 14mm 12mm; color: #111827; font-size: 9.5px; }
    .title { text-align: center; font-size: 13px; font-weight: 700; letter-spacing: 0.4px; margin-bottom: 12px; }
    .meta { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: 8px; margin-bottom: 12px; border-bottom: 1px solid #d1d5db; }
    .company { font-size: 15px; font-weight: 700; }
    .date { font-size: 10px; color: #374151; }
    .party-block { margin-bottom: 14px; page-break-inside: avoid; }
    .party-heading { font-size: 10.5px; font-weight: 700; color: #111827; margin-bottom: 5px; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    th, td { border: 1px solid #d1d5db; padding: 4px 5px; vertical-align: middle; }
    th { background: #f3f4f6; font-weight: 700; text-align: left; font-size: 9px; }
    th.num, td.num { text-align: right; white-space: nowrap; }
    tr { page-break-inside: avoid; }
    .total-row td { font-weight: 700; background: #f9fafb; border-top: 1px solid #9ca3af; }
    .grand-total-table { margin-top: 12px; }
    .grand-total-table td { font-weight: 700; background: #f9fafb; border: 1px solid #9ca3af; padding: 6px; font-size: 9.5px; }
    .sig-wrap { margin-top: 28px; display: flex; justify-content: flex-end; }
    .sig-box { display: inline-block; text-align: center; font-size: 10px; min-width: 115px; }
    .sig-watermark { font-size: 9px; font-style: italic; color: #cbd5e1; margin-bottom: 3px; letter-spacing: 0.3px; }
    .sig-line { width: 100%; border-top: 1px solid #cbd5e1; margin-bottom: 4px; }
    .sig-company { font-size: 9.5px; font-weight: 700; color: #1e293b; text-align: right; }
    .sig-label { font-size: 7.5px; color: #94a3b8; margin-top: 2px; text-align: right; letter-spacing: 0.4px; }
    .footer-note { margin-top: 14px; padding-top: 10px; border-top: 1px solid #e5e7eb; text-align: center; font-size: 9px; color: #6b7280; }
  </style>
</head>
<body>
  <div class="title">${escapeHtml(docTitle)}</div>
  <div class="meta">
    <div class="company">${escapeHtml(companyName)}</div>
    <div class="date">Date: ${escapeHtml(format(new Date(), "dd-MM-yyyy"))}</div>
  </div>
  ${tableHtml}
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
}

function openPrintPdfPreview(
  docTitle: string,
  headers: string[],
  rows: string[][],
  totalsRow: string[],
  rightAlignFromCol: number,
  landscape = false
) {
  const thHtml = headers
    .map(
      (h, i) =>
        `<th class="${i >= rightAlignFromCol ? "num" : ""}">${escapeHtml(h)}</th>`
    )
    .join("");
  const bodyHtml = rows
    .map(
      (r) =>
        `<tr>${r
          .map(
            (cell, i) =>
              `<td class="${i >= rightAlignFromCol ? "num" : ""}">${escapeHtml(cell)}</td>`
          )
          .join("")}</tr>`
    )
    .join("");
  const totalHtml =
    totalsRow.length > 0
      ? `<tr class="total-row">${totalsRow
          .map(
            (cell, i) =>
              `<td class="${i >= rightAlignFromCol ? "num" : ""}">${escapeHtml(cell)}</td>`
          )
          .join("")}</tr>`
      : "";

  openPurchasePrintDocument(
    docTitle,
    `<table><thead><tr>${thHtml}</tr></thead><tbody>${bodyHtml}${totalHtml}</tbody></table>`,
    landscape
  );
}

export async function exportSinglePartyExcel(
  party: PurchaseReportPartyGroup | null,
  items: Record<string, any>[]
) {
  if (!party || items.length === 0) {
    toast.info("No invoices to export.");
    return;
  }
  try {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Invoices");
    const headers = [
      "Date",
      "Party Bill No.",
      "Invoice No",
      "Invoice Type",
      "Source Type",
      "Qty",
      "Taxable Amount",
      "GST Amount",
      "Debit Note",
      "Discount Debit Note",
      "TDS Amount",
      "Net Amount",
      "Paid Amount",
      "Pending Amount",
      "Payment Status",
    ];
    const numFmt = "#,##,##0.00";
    const headerRow = ws.addRow(headers);
    headerRow.font = { bold: true, size: 11 };
    headerRow.height = 22;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF3F4F6" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD1D5DB" } },
        bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
    });
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };

    let sumQty = 0;
    let sumTax = 0;
    let sumGst = 0;
    let sumDn = 0;
    let sumDdn = 0;
    let sumTds = 0;
    let sumNet = 0;
    let sumPaid = 0;
    let sumPend = 0;

    items.forEach((it) => {
      const qty = Number(it.qty || 0);
      const tax = Number(it.taxableAmount || 0);
      const gst = Number(it.gstAmount ?? it.sgst + it.cgst + it.igst);
      const dn = Number(it.debitNoteAmount || 0);
      const ddn = Number(it.discountDebitNoteAmount || 0);
      const tds = Number(it.tds || 0);
      const net = Number(it.netAmount || 0);
      const paid = Number(it.paidAmount || 0);
      const pend = Number(it.balanceAmount || 0);
      sumQty += qty;
      sumTax += tax;
      sumGst += gst;
      sumDn += dn;
      sumDdn += ddn;
      sumTds += tds;
      sumNet += net;
      sumPaid += paid;
      sumPend += pend;

      const r = ws.addRow([
        fmtDate(it.date, "—"),
        it.partyBillNo || "-",
        it.invoiceNo,
        it.invoiceType || "",
        it.invoiceFor || "",
        qty,
        tax,
        gst,
        dn,
        ddn,
        tds,
        net,
        paid,
        pend,
        it.paymentStatus || "Due",
      ]);
      r.eachCell((cell, colNumber) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFE5E7EB" } },
          bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        if (colNumber >= 6 && colNumber <= 14) {
          cell.numFmt = numFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });
    });

    const totalRow = ws.addRow([
      "",
      "TOTAL",
      `${items.length} invoice(s)`,
      "",
      "",
      sumQty,
      sumTax,
      sumGst,
      sumDn,
      sumDdn,
      sumTds,
      sumNet,
      sumPaid,
      sumPend,
      "",
    ]);
    totalRow.font = { bold: true, size: 11 };
    totalRow.eachCell((cell, colNumber) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFEF3C7" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF9CA3AF" } },
        bottom: { style: "medium", color: { argb: "FF4B5563" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
      if (colNumber >= 6 && colNumber <= 14) {
        cell.numFmt = numFmt;
        cell.alignment = { vertical: "middle", horizontal: "right" };
      }
    });

    ws.columns.forEach((col, i) => {
      col.width = i === 2 ? 22 : i >= 5 && i <= 13 ? 16 : 14;
    });

    await downloadExcelWorkbook(
      wb,
      `${party.partyName.replace(/[^a-zA-Z0-9]+/g, "_")}-invoices-${format(
        new Date(),
        "yyyy-MM-dd"
      )}.xlsx`,
      `Exported ${party.partyName} Excel.`
    );
  } catch (err: any) {
    toast.error(err?.message || "Failed to export Excel");
  }
}

export function exportSinglePartyPdf(
  party: PurchaseReportPartyGroup | null,
  items: Record<string, any>[]
) {
  if (!party || items.length === 0) {
    toast.info("No invoices to export.");
    return;
  }
  const rowsHtml = items
    .map((it, idx) => {
      const gst = Number(it.gstAmount ?? it.sgst + it.cgst + it.igst);
      return `<tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td style="white-space:nowrap;">${escapeHtml(fmtDate(it.date, "—"))}</td>
        <td>${escapeHtml(it.partyBillNo || "-")}</td>
        <td><div><strong>${escapeHtml(it.invoiceNo)}</strong></div><div style="font-size:7px;color:#6b7280;">${escapeHtml(it.invoiceType || "")}</div></td>
        <td>${escapeHtml(it.invoiceFor || "")}</td>
        <td class="num">${Number(it.qty || 0)}</td>
        <td class="num">&#8377;${fmtIndianNumber(it.taxableAmount)}</td>
        <td class="num">&#8377;${fmtIndianNumber(gst)}</td>
        <td class="num">&#8377;${fmtIndianNumber(it.debitNoteAmount || 0)}</td>
        <td class="num">&#8377;${fmtIndianNumber(it.discountDebitNoteAmount || 0)}</td>
        <td class="num">&#8377;${fmtIndianNumber(it.tds || 0)}</td>
        <td class="num">&#8377;${fmtIndianNumber(it.netAmount)}</td>
        <td class="num">&#8377;${fmtIndianNumber(it.paidAmount)}</td>
        <td class="num">&#8377;${fmtIndianNumber(it.balanceAmount)}</td>
        <td style="text-align:center;"><div>${escapeHtml(it.paymentStatus || "Due")}</div>${
          it.dueDate ? `<div style="font-size:7px;color:#6b7280;">Due Date: ${escapeHtml(fmtDate(it.dueDate, "—"))}</div>` : ""
        }</td>
      </tr>`;
    })
    .join("");

  const sum = (fn: (i: Record<string, any>) => number) =>
    items.reduce((s, i) => s + fn(i), 0);

  const tableHtml = `
    <div style="margin-bottom:8px;">
      <div style="font-size:13px;font-weight:700;color:#111827;">${escapeHtml(party.partyName)}</div>
      <div style="font-size:9px;color:#6b7280;">Outstanding invoices</div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="text-align:center;">Sr No</th>
          <th>Date</th>
          <th>Party Bill No.</th>
          <th>Invoice No</th>
          <th>Source Type</th>
          <th class="num">Qty</th>
          <th class="num">Taxable Amount</th>
          <th class="num">GST Amount</th>
          <th class="num">Debit Note</th>
          <th class="num">Discount Debit Note</th>
          <th class="num">TDS Amount</th>
          <th class="num">Net Amount</th>
          <th class="num">Paid Amount</th>
          <th class="num">Pending Amount</th>
          <th style="text-align:center;">Payment Status</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        <tr class="total-row">
          <td colspan="5"></td>
          <td class="num">${sum((i) => Number(i.qty || 0))}</td>
          <td class="num">&#8377;${fmtIndianNumber(sum((i) => Number(i.taxableAmount || 0)))}</td>
          <td class="num">&#8377;${fmtIndianNumber(sum((i) => Number(i.gstAmount ?? i.sgst + i.cgst + i.igst)))}</td>
          <td class="num">&#8377;${fmtIndianNumber(sum((i) => Number(i.debitNoteAmount || 0)))}</td>
          <td class="num">&#8377;${fmtIndianNumber(sum((i) => Number(i.discountDebitNoteAmount || 0)))}</td>
          <td class="num">&#8377;${fmtIndianNumber(sum((i) => Number(i.tds || 0)))}</td>
          <td class="num">&#8377;${fmtIndianNumber(sum((i) => Number(i.netAmount || 0)))}</td>
          <td class="num">&#8377;${fmtIndianNumber(sum((i) => Number(i.paidAmount || 0)))}</td>
          <td class="num">&#8377;${fmtIndianNumber(sum((i) => Number(i.balanceAmount || 0)))}</td>
          <td></td>
        </tr>
      </tbody>
    </table>`;

  openPurchasePrintDocument(party.partyName, tableHtml, false);
}

export async function exportPartySummaryExcel(
  parties: PurchaseReportPartyGroup[],
  selectedKey: string
) {
  if (parties.length === 0) {
    toast.info("No summary records to export.");
    return;
  }
  try {
    const wb = new ExcelJS.Workbook();
    const isOutstanding = selectedKey === "outstanding-invoice";
    const ws = wb.addWorksheet(isOutstanding ? "Outstanding Summary" : "Party Summary");

    const headers = isOutstanding
      ? [
          "Party Name",
          "Invoices",
          "Qty",
          "Taxable Amount",
          "GST Amount",
          "Debit Note",
          "Discount Debit Note",
          "TDS Amount",
          "Net Amount",
          "Paid Amount",
          "Pending Amount",
        ]
      : [
          "Party Name",
          "Invoices",
          "Qty",
          "Taxable Amount",
          "SGST",
          "CGST",
          "IGST",
          "Before TDS",
          "TDS",
          "Net Amount",
        ];
    const headerRow = ws.addRow(headers);
    headerRow.font = { bold: true, size: 11 };
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF3F4F6" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD1D5DB" } },
        bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    });
    headerRow.height = 22;
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };

    const numFmt = "#,##,##0.00";
    const colSums = new Array(headers.length - 1).fill(0);

    for (const p of parties) {
      const vals = isOutstanding
        ? [
            Number(p.count || 0),
            Number(p.qty || 0),
            Number(p.taxableAmount || 0),
            Number(p.gstAmount ?? p.sgst + p.cgst + p.igst),
            Number(p.debitNoteAmount ?? 0),
            Number(p.discountDebitNoteAmount ?? 0),
            Number(p.tds || 0),
            Number(p.netAmount || 0),
            Number(p.paidAmount || 0),
            Number(p.pendingAmount ?? p.balanceAmount),
          ]
        : [
            Number(p.count || 0),
            Number(p.qty || 0),
            Number(p.taxableAmount || 0),
            Number(p.sgst || 0),
            Number(p.cgst || 0),
            Number(p.igst || 0),
            Number(p.beforeTds || 0),
            Number(p.tds || 0),
            Number(p.netAmount || 0),
          ];
      vals.forEach((v, idx) => {
        colSums[idx] += v;
      });

      const row = ws.addRow([p.partyName, ...vals]);
      row.eachCell((cell, colNumber) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFE5E7EB" } },
          bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        if (colNumber > 1) {
          cell.numFmt = numFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });
    }

    const totalRow = ws.addRow(["TOTAL", ...colSums]);
    totalRow.font = { bold: true, size: 11 };
    totalRow.height = 22;
    totalRow.eachCell((cell, colNumber) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFEF3C7" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF111827" } },
        bottom: { style: "medium", color: { argb: "FF111827" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
      if (colNumber > 1) {
        cell.numFmt = numFmt;
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });

    ws.columns.forEach((col, i) => {
      let maxLen = headers[i].length + 6;
      col.eachCell?.({ includeEmpty: false }, (cell) => {
        const valStr = cell.value != null ? String(cell.value) : "";
        const len = i === 0 ? valStr.length + 4 : Math.max(valStr.length + 6, 14);
        if (len > maxLen) maxLen = len;
      });
      col.width = Math.min(maxLen, 42);
    });

    await downloadExcelWorkbook(
      wb,
      `purchase-${selectedKey}-summary-${format(new Date(), "yyyy-MM-dd")}.xlsx`,
      "Exported summary Excel."
    );
  } catch (err: any) {
    toast.error(err?.message || "Failed to export summary Excel");
  }
}

export async function exportPartyDetailExcel(
  parties: PurchaseReportPartyGroup[],
  selectedKey: string
) {
  const sortedParties = [...parties].sort((a, b) =>
    a.partyName.localeCompare(b.partyName)
  );
  const allItems = sortedParties.flatMap((p) => p.items || []);
  if (allItems.length === 0) {
    toast.info("No detail records to export.");
    return;
  }
  try {
    const wb = new ExcelJS.Workbook();

    if (selectedKey === "outstanding-invoice") {
      const ws = wb.addWorksheet("Detailed Report");
      const numFmt = "#,##,##0.00";

      const titleRow = ws.addRow(["Outstanding Invoices - Party-wise Detailed Report"]);
      titleRow.font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
      titleRow.height = 24;
      ws.mergeCells("A1:O1");
      titleRow.getCell(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0F172A" },
      };
      titleRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" };

      const subRow = ws.addRow([
        `${parties.length} parties · ${allItems.length} invoice(s) · Each party: heading, its invoices, then party total`,
      ]);
      subRow.font = { italic: true, size: 10, color: { argb: "FF475569" } };
      subRow.height = 18;
      ws.mergeCells("A2:O2");

      const headers = [
        "Date",
        "Party Bill No.",
        "Invoice No",
        "Invoice Type",
        "Source Type",
        "Qty",
        "Taxable Amount",
        "GST Amount",
        "Debit Note",
        "Discount Debit Note",
        "TDS Amount",
        "Net Amount",
        "Paid Amount",
        "Pending Amount",
        "Payment Status",
      ];
      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true, size: 10 };
      headerRow.height = 22;
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF3F4F6" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD1D5DB" } },
          bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        cell.alignment = { vertical: "middle", horizontal: "left" };
      });

      for (const p of parties) {
        ws.addRow([]);
        const pRow = ws.addRow([
          `PARTY: ${p.partyName}`,
          "",
          "",
          `${p.count} invoice(s)`,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
        ]);
        const pRowNum = pRow.number;
        ws.mergeCells(`A${pRowNum}:C${pRowNum}`);
        pRow.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
        pRow.height = 20;
        pRow.eachCell({ includeEmpty: true }, (cell) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFE2E8F0" },
          };
          cell.border = {
            top: { style: "thin", color: { argb: "FF94A3B8" } },
            bottom: { style: "thin", color: { argb: "FF94A3B8" } },
          };
          cell.alignment = { vertical: "middle", horizontal: "left" };
        });

        for (const it of p.items || []) {
          const invRow = ws.addRow([
            fmtDate(it.date, "—"),
            it.partyBillNo || "-",
            it.invoiceNo,
            it.invoiceType,
            it.invoiceFor,
            Number(it.qty || 0),
            Number(it.taxableAmount || 0),
            Number(it.gstAmount ?? it.sgst + it.cgst + it.igst),
            Number(it.debitNoteAmount ?? 0),
            Number(it.discountDebitNoteAmount ?? 0),
            Number(it.tds || 0),
            Number(it.netAmount || 0),
            Number(it.paidAmount || 0),
            Number(it.balanceAmount || 0),
            it.paymentStatus || "Due",
          ]);
          invRow.eachCell((cell, colNumber) => {
            cell.border = {
              top: { style: "thin", color: { argb: "FFE5E7EB" } },
              bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
              left: { style: "thin", color: { argb: "FFE5E7EB" } },
              right: { style: "thin", color: { argb: "FFE5E7EB" } },
            };
            if (colNumber >= 6 && colNumber <= 14) {
              cell.numFmt = numFmt;
              cell.alignment = { vertical: "middle", horizontal: "right" };
            } else {
              cell.alignment = { vertical: "middle", horizontal: "left" };
            }
          });
        }

        const ptRow = ws.addRow([
          `TOTAL: ${p.partyName}`,
          "",
          "",
          `${p.count} invoice(s)`,
          "",
          Number(p.qty || 0),
          Number(p.taxableAmount || 0),
          Number(p.gstAmount ?? p.sgst + p.cgst + p.igst),
          Number(p.debitNoteAmount ?? 0),
          Number(p.discountDebitNoteAmount ?? 0),
          Number(p.tds || 0),
          Number(p.netAmount || 0),
          Number(p.paidAmount || 0),
          Number(p.pendingAmount ?? p.balanceAmount),
          "",
        ]);
        const ptRowNum = ptRow.number;
        ws.mergeCells(`A${ptRowNum}:C${ptRowNum}`);
        ptRow.font = { bold: true, size: 10 };
        ptRow.height = 20;
        ptRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFEF3C7" },
          };
          cell.border = {
            top: { style: "thin", color: { argb: "FF9CA3AF" } },
            bottom: { style: "thin", color: { argb: "FF111827" } },
            left: { style: "thin", color: { argb: "FFE5E7EB" } },
            right: { style: "thin", color: { argb: "FFE5E7EB" } },
          };
          if (colNumber >= 6 && colNumber <= 14) {
            cell.numFmt = numFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      }

      ws.columns.forEach((col, i) => {
        col.width = i === 2 ? 20 : i >= 5 && i <= 13 ? 16 : 14;
      });

      await downloadExcelWorkbook(
        wb,
        `purchase-outstanding-detail-${format(new Date(), "yyyy-MM-dd")}.xlsx`,
        "Exported outstanding detail Excel."
      );
      return;
    }

    const ws = wb.addWorksheet(
      selectedKey === "party-statement" ? "Party Statement" : "Party Detail"
    );
    const headers = [
      "Party Name",
      "Date",
      "Party Bill No.",
      "Invoice No",
      "Invoice Type",
      "Invoice For",
      "Qty",
      "Taxable Amount",
      "SGST",
      "CGST",
      "IGST",
      "Before TDS",
      "TDS",
      "Net Amount",
      "Cumulative Amount",
    ];
    const numStartCol = 7;
    const numFmt = "#,##,##0.00";

    const headerRow = ws.addRow(headers);
    headerRow.font = { bold: true, size: 11 };
    headerRow.height = 22;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF3F4F6" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD1D5DB" } },
        bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    });
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };

    let sumQty = 0;
    let sumTaxable = 0;
    let sumSgst = 0;
    let sumCgst = 0;
    let sumIgst = 0;
    let sumBeforeTds = 0;
    let sumTds = 0;
    let sumNet = 0;

    for (const it of allItems) {
      sumQty += Number(it.qty || 0);
      sumTaxable += Number(it.taxableAmount || 0);
      sumSgst += Number(it.sgst || 0);
      sumCgst += Number(it.cgst || 0);
      sumIgst += Number(it.igst || 0);
      sumBeforeTds += Number(it.beforeTds || 0);
      sumTds += Number(it.tds || 0);
      sumNet += Number(it.netAmount || 0);

      const row = ws.addRow([
        it.partyName,
        fmtDate(it.date, "—"),
        it.partyBillNo,
        it.invoiceNo,
        it.invoiceType,
        it.invoiceFor,
        Number(it.qty || 0),
        Number(it.taxableAmount || 0),
        Number(it.sgst || 0),
        Number(it.cgst || 0),
        Number(it.igst || 0),
        Number(it.beforeTds || 0),
        Number(it.tds || 0),
        Number(it.netAmount || 0),
        Number(it.cumulativeAmount ?? 0),
      ]);
      row.eachCell((cell, colNumber) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFE5E7EB" } },
          bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        if (colNumber >= numStartCol) {
          cell.numFmt = numFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else if (colNumber === 2) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });
    }

    const totalRow = ws.addRow([
      "TOTAL",
      "",
      "",
      "",
      `${allItems.length} invoice(s)`,
      "",
      sumQty,
      sumTaxable,
      sumSgst,
      sumCgst,
      sumIgst,
      sumBeforeTds,
      sumTds,
      sumNet,
      "",
    ]);
    totalRow.font = { bold: true, size: 11 };
    totalRow.height = 22;
    totalRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFEF3C7" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF111827" } },
        bottom: { style: "medium", color: { argb: "FF111827" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
      if (colNumber >= numStartCol && colNumber < headers.length) {
        cell.numFmt = numFmt;
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });

    ws.columns.forEach((col, i) => {
      let maxLen = headers[i].length + 6;
      col.eachCell?.({ includeEmpty: false }, (cell) => {
        const valStr = cell.value != null ? String(cell.value) : "";
        const len = i < numStartCol - 1 ? valStr.length + 4 : Math.max(valStr.length + 6, 14);
        if (len > maxLen) maxLen = len;
      });
      col.width = Math.min(maxLen, 42);
    });

    await downloadExcelWorkbook(
      wb,
      `purchase-${selectedKey}-detail-${format(new Date(), "yyyy-MM-dd")}.xlsx`,
      "Exported detail Excel."
    );
  } catch (err: any) {
    toast.error(err?.message || "Failed to export detail Excel");
  }
}

export async function exportPurchaseSummaryExcel(
  rows: PurchaseSummaryRow[],
  total: PurchaseSummaryTotal,
  groupBy: "month-sku" | "sku"
) {
  if (rows.length === 0) {
    toast.info("No purchase summary records to export.");
    return;
  }
  try {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Purchase Summary");
    const isMonthSku = groupBy === "month-sku";
    const headers = [
      ...(isMonthSku ? ["Month"] : []),
      "SKU",
      "Source",
      "Unit",
      "Purchase Qty",
      "Purchase Amount",
      "Return Qty",
      "Return Amount",
      "Net Qty",
      "Net Amount",
    ];
    const numStartCol = isMonthSku ? 5 : 4;
    const numFmt = "#,##,##0.00";

    const headerRow = ws.addRow(headers);
    headerRow.font = { bold: true, size: 11 };
    headerRow.height = 22;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF3F4F6" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD1D5DB" } },
        bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    });
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };

    for (const r of rows) {
      const vals = [
        ...(isMonthSku ? [r.month] : []),
        r.sku,
        r.source,
        r.unit,
        Number(r.purchaseQty || 0),
        Number(r.purchaseAmount || 0),
        Number(r.returnQty || 0),
        Number(r.returnAmount || 0),
        Number(r.netQty || 0),
        Number(r.netAmount || 0),
      ];
      const row = ws.addRow(vals);
      row.eachCell((cell, colNumber) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFE5E7EB" } },
          bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        if (colNumber >= numStartCol) {
          cell.numFmt = numFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });
    }

    const totalRow = ws.addRow([
      ...(isMonthSku ? ["TOTAL"] : []),
      ...(isMonthSku ? [""] : ["TOTAL"]),
      "",
      "",
      Number(total.purchaseQty || 0),
      Number(total.purchaseAmount || 0),
      Number(total.returnQty || 0),
      Number(total.returnAmount || 0),
      Number(total.netQty || 0),
      Number(total.netAmount || 0),
    ]);
    totalRow.font = { bold: true, size: 11 };
    totalRow.height = 22;
    totalRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFEF3C7" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF111827" } },
        bottom: { style: "medium", color: { argb: "FF111827" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
      if (colNumber >= numStartCol) {
        cell.numFmt = numFmt;
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });

    ws.columns.forEach((col, i) => {
      let maxLen = headers[i].length + 6;
      col.eachCell?.({ includeEmpty: false }, (cell) => {
        const valStr = cell.value != null ? String(cell.value) : "";
        const len = i < numStartCol - 1 ? valStr.length + 4 : Math.max(valStr.length + 6, 14);
        if (len > maxLen) maxLen = len;
      });
      col.width = Math.min(maxLen, 42);
    });

    await downloadExcelWorkbook(
      wb,
      `purchase-summary-${groupBy}-${format(new Date(), "yyyy-MM-dd")}.xlsx`,
      "Exported Purchase Summary Excel."
    );
  } catch (err: any) {
    toast.error(err?.message || "Failed to export Purchase Summary Excel");
  }
}

export function exportPurchaseSummaryPdf(
  rows: PurchaseSummaryRow[],
  total: PurchaseSummaryTotal,
  groupBy: "month-sku" | "sku",
  startDate: string,
  endDate: string,
  selectedParty: string
) {
  if (rows.length === 0) {
    toast.info("No purchase summary records to export.");
    return;
  }
  const isMonthSku = groupBy === "month-sku";
  const headers = [
    ...(isMonthSku ? ["Month"] : []),
    "SKU",
    "Source",
    "Purchase Qty",
    "Purchase Amount",
    "Return Qty",
    "Return Amount",
    "Net Qty",
    "Net Amount",
  ];
  const numStart = isMonthSku ? 3 : 2;
  const thHtml = headers
    .map((h, i) => `<th class="${i >= numStart ? "num" : ""}">${escapeHtml(h)}</th>`)
    .join("");

  const bodyHtml = rows
    .map((r) => {
      const monthCell = isMonthSku ? `<td>${escapeHtml(r.month)}</td>` : "";
      return `<tr>
        ${monthCell}
        <td><strong>${escapeHtml(r.sku)}</strong></td>
        <td>${escapeHtml(r.source)}</td>
        <td class="num"><div><strong>${escapeHtml(String(r.purchaseQty))}</strong></div><div style="font-size:7.5px;color:#6b7280;">${escapeHtml(r.unit)}</div></td>
        <td class="num">${escapeHtml(fmtMoney(r.purchaseAmount))}</td>
        <td class="num"><div><strong>${escapeHtml(String(r.returnQty))}</strong></div><div style="font-size:7.5px;color:#6b7280;">${escapeHtml(r.unit)}</div></td>
        <td class="num">${escapeHtml(fmtMoney(r.returnAmount))}</td>
        <td class="num"><div><strong>${escapeHtml(String(r.netQty))}</strong></div><div style="font-size:7.5px;color:#6b7280;">${escapeHtml(r.unit)}</div></td>
        <td class="num"><strong>${escapeHtml(fmtMoney(r.netAmount))}</strong></td>
      </tr>`;
    })
    .join("");

  const totalHtml = `<tr class="total-row">
    <td colspan="${numStart}">total: ${total.count}</td>
    <td class="num">${escapeHtml(total.purchaseQty.toLocaleString("en-IN"))}</td>
    <td class="num">${escapeHtml(fmtMoney(total.purchaseAmount))}</td>
    <td class="num">${escapeHtml(total.returnQty.toLocaleString("en-IN"))}</td>
    <td class="num">${escapeHtml(fmtMoney(total.returnAmount))}</td>
    <td class="num">${escapeHtml(total.netQty.toLocaleString("en-IN"))}</td>
    <td class="num">${escapeHtml(fmtMoney(total.netAmount))}</td>
  </tr>`;

  const dateLabel =
    startDate && endDate ? `${startDate} - ${endDate}` : "All dates";
  const partyLabel = selectedParty === "All" ? "All parties" : selectedParty;
  const modeLabel = isMonthSku ? "Month & SKU" : "SKU";
  const subHtml = `<div style="font-size:9px;color:#475569;margin-bottom:8px;">${escapeHtml(modeLabel)} · ${escapeHtml(dateLabel)} · ${escapeHtml(partyLabel)}</div>`;

  openPurchasePrintDocument(
    "Purchase Summary",
    subHtml + `<table style="font-size:8.5px;"><thead><tr>${thHtml}</tr></thead><tbody>${bodyHtml}${totalHtml}</tbody></table>`,
    false
  );
}

export function exportPartySummaryPdf(
  parties: PurchaseReportPartyGroup[],
  grandTotal: Record<string, number>,
  selectedKey: string,
  selectedLabel: string
) {
  if (parties.length === 0) {
    toast.info("No summary records to export.");
    return;
  }
  if (selectedKey === "outstanding-invoice") {
    const headers = [
      "Sr No",
      "Party Name",
      "Qty",
      "Taxable Amount",
      "GST Amount",
      "Debit Note",
      "Discount Debit Note",
      "TDS Amount",
      "Net Amount",
      "Paid Amount",
      "Pending Amount",
    ];
    const rows = parties.map((p, idx) => [
      String(idx + 1),
      `${p.partyName} (${p.count})`,
      String(p.qty),
      fmtMoney(p.taxableAmount),
      fmtMoney(p.gstAmount ?? p.sgst + p.cgst + p.igst),
      fmtMoney(p.debitNoteAmount ?? 0),
      fmtMoney(p.discountDebitNoteAmount ?? 0),
      fmtMoney(p.tds),
      fmtMoney(p.netAmount),
      fmtMoney(p.paidAmount),
      fmtMoney(p.pendingAmount ?? p.balanceAmount),
    ]);
    const totalsRow = [
      "",
      "",
      String(grandTotal.qty || 0),
      fmtMoney(grandTotal.taxableAmount || 0),
      fmtMoney(
        grandTotal.gstAmount ??
          (grandTotal.sgst || 0) + (grandTotal.cgst || 0) + (grandTotal.igst || 0)
      ),
      fmtMoney(grandTotal.debitNoteAmount || 0),
      fmtMoney(grandTotal.discountDebitNoteAmount || 0),
      fmtMoney(grandTotal.tds || 0),
      fmtMoney(grandTotal.netAmount || 0),
      fmtMoney(grandTotal.paidAmount || 0),
      fmtMoney(grandTotal.pendingAmount ?? grandTotal.balanceAmount ?? 0),
    ];
    openPrintPdfPreview(
      "OUTSTANDING INVOICE - SUMMARY",
      headers,
      rows,
      totalsRow,
      2,
      false
    );
    return;
  }

  const headers = [
    "Party Name",
    "Invoices",
    "Qty",
    "Taxable Amount",
    "SGST",
    "CGST",
    "IGST",
    "Before TDS",
    "TDS",
    "Net Amount",
  ];
  const rows = parties.map((p) => [
    p.partyName,
    String(p.count),
    String(p.qty),
    fmtMoney(p.taxableAmount),
    fmtMoney(p.sgst),
    fmtMoney(p.cgst),
    fmtMoney(p.igst),
    fmtMoney(p.beforeTds),
    fmtMoney(p.tds),
    fmtMoney(p.netAmount),
  ]);
  const sumInvoices = parties.reduce((s, p) => s + Number(p.count || 0), 0);
  const totalsRow = [
    "TOTAL",
    String(sumInvoices),
    String(grandTotal.qty || 0),
    fmtMoney(grandTotal.taxableAmount || 0),
    fmtMoney(grandTotal.sgst || 0),
    fmtMoney(grandTotal.cgst || 0),
    fmtMoney(grandTotal.igst || 0),
    fmtMoney(grandTotal.beforeTds || 0),
    fmtMoney(grandTotal.tds || 0),
    fmtMoney(grandTotal.netAmount || 0),
  ];
  const titleLabel =
    selectedKey === "party-statement"
      ? "PARTY STATEMENT - SUMMARY"
      : `${selectedLabel.toUpperCase()} - SUMMARY`;
  openPrintPdfPreview(titleLabel, headers, rows, totalsRow, 1, false);
}

export function exportPartyDetailPdf(
  parties: PurchaseReportPartyGroup[],
  grandTotal: Record<string, number>,
  selectedKey: string,
  selectedLabel: string
) {
  const detailItemsList = parties.flatMap((p) => p.items || []);
  if (parties.length === 0 || detailItemsList.length === 0) {
    toast.info("No detail records to export.");
    return;
  }
  const headers = [
    "Date",
    "Party Bill No.",
    "Invoice No",
    "Invoice For",
    "Qty",
    "Taxable Amount",
    "SGST",
    "CGST",
    "IGST",
    "Before TDS",
    "TDS",
    "Net Amount",
    "Cumulative Amount",
  ];
  const thHtml = headers
    .map((h, i) => `<th class="${i >= 4 ? "num" : ""}">${escapeHtml(h)}</th>`)
    .join("");

  const partyBlocksHtml = parties
    .map((p) => {
      const rowsHtml = (p.items || [])
        .map(
          (it) => `<tr>
            <td>${escapeHtml(fmtDate(it.date, "—"))}</td>
            <td>${escapeHtml(it.partyBillNo)}</td>
            <td>${escapeHtml(it.invoiceNo)}</td>
            <td>${escapeHtml(it.invoiceFor)}</td>
            <td class="num">${escapeHtml(String(it.qty))}</td>
            <td class="num">${escapeHtml(fmtMoney(it.taxableAmount))}</td>
            <td class="num">${escapeHtml(fmtMoney(it.sgst))}</td>
            <td class="num">${escapeHtml(fmtMoney(it.cgst))}</td>
            <td class="num">${escapeHtml(fmtMoney(it.igst))}</td>
            <td class="num">${escapeHtml(fmtMoney(it.beforeTds))}</td>
            <td class="num">${escapeHtml(fmtMoney(it.tds))}</td>
            <td class="num">${escapeHtml(fmtMoney(it.netAmount))}</td>
            <td class="num">${escapeHtml(fmtMoney(it.cumulativeAmount ?? 0))}</td>
          </tr>`
        )
        .join("");

      const partyTotalRow = `<tr class="total-row">
        <td colspan="4">Total</td>
        <td class="num">${escapeHtml(String(p.qty))}</td>
        <td class="num">${escapeHtml(fmtMoney(p.taxableAmount))}</td>
        <td class="num">${escapeHtml(fmtMoney(p.sgst))}</td>
        <td class="num">${escapeHtml(fmtMoney(p.cgst))}</td>
        <td class="num">${escapeHtml(fmtMoney(p.igst))}</td>
        <td class="num">${escapeHtml(fmtMoney(p.beforeTds))}</td>
        <td class="num">${escapeHtml(fmtMoney(p.tds))}</td>
        <td class="num">${escapeHtml(fmtMoney(p.netAmount))}</td>
        <td></td>
      </tr>`;

      return `<div class="party-block">
        <div class="party-heading">${escapeHtml(p.partyName)} (${p.count})</div>
        <table>
          <thead><tr>${thHtml}</tr></thead>
          <tbody>${rowsHtml}${partyTotalRow}</tbody>
        </table>
      </div>`;
    })
    .join("");

  const grandTotalHtml = `<table class="grand-total-table">
    <tbody>
      <tr>
        <td>GRAND TOTAL</td>
        <td class="num">${escapeHtml(String(grandTotal.qty || 0))}</td>
        <td class="num">${escapeHtml(fmtMoney(grandTotal.taxableAmount || 0))}</td>
        <td class="num">${escapeHtml(fmtMoney(grandTotal.sgst || 0))}</td>
        <td class="num">${escapeHtml(fmtMoney(grandTotal.cgst || 0))}</td>
        <td class="num">${escapeHtml(fmtMoney(grandTotal.igst || 0))}</td>
        <td class="num">${escapeHtml(fmtMoney(grandTotal.beforeTds || 0))}</td>
        <td class="num">${escapeHtml(fmtMoney(grandTotal.tds || 0))}</td>
        <td class="num">${escapeHtml(fmtMoney(grandTotal.netAmount || 0))}</td>
      </tr>
    </tbody>
  </table>`;

  const titleLabel =
    selectedKey === "party-statement"
      ? "PARTY STATEMENT - DETAILED"
      : `${selectedLabel.toUpperCase()} - DETAILED`;
  openPurchasePrintDocument(titleLabel, partyBlocksHtml + grandTotalHtml, false);
}
