import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import type { MaterialIssueNote, MinTakaEntry } from "../types/min.types";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

export function downloadMinPdf(
  note: MaterialIssueNote,
  company?: Company | null,
  options?: { mode?: "issue" | "next-process"; bundleSize?: number }
) {
  const mode = options?.mode || "issue";
  const bundleSize = Math.max(1, Math.min(500, Number(options?.bundleSize) || 100));
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 10;
  const contentW = pageW - margin * 2;
  let y = 12;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 18) {
      doc.addPage();
      y = 12;
    }
  };

  const companyName = company?.companyName || "ORDEROS ENTERPRISE";
  const companyAddress = [
    company?.addressLine1,
    company?.city,
    company?.state,
    company?.pincode,
  ]
    .filter(Boolean)
    .join(", ");
  const companyGst = company?.gstNumber || "-";
  const companyContact = [(company as any)?.contactPerson, company?.phone]
    .filter(Boolean)
    .join(" | No. ");
  const lots = Array.isArray(note.lotDetails) ? note.lotDetails : [];
  const primaryLot = lots[0] || null;
  const items = Array.isArray(note.items) ? note.items : [];

  if (mode === "next-process") {
    const deptReturnTitle = `${(note.department || "CUTTING").toUpperCase()} RETURN DETAIL`;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(10, 14, 26);
    doc.text(deptReturnTitle, pageW / 2, y, { align: "center" });
    y += 3;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageW - margin, y);
    y += 5;

    doc.setFontSize(10.5);
    doc.text(companyName, margin, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(note.party?.partyName || note.partyName || "-", pageW - margin, y, {
      align: "right",
    });
    y += 4.5;
    if (companyContact) {
      doc.text(`Contact. ${companyContact}`, margin, y);
      y += 4;
    }
    y += 2;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "grid",
      styles: { fontSize: 7.5, cellPadding: 1.6, textColor: [10, 14, 26], lineColor: [203, 213, 225] },
      body: [
        ["SKU.", primaryLot?.productSku || primaryLot?.masterSku || "-", "REMARKS.", note.remarks || "N/A"],
        ["LOT NO.", lots.length > 0 ? lots.map((l) => l.lotNo).join(", ") : "-", "ORDER DATE.", fmtDate(note.issueDate)],
      ],
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 22 },
        1: { cellWidth: contentW / 2 - 22 },
        2: { fontStyle: "bold", cellWidth: 24 },
        3: { cellWidth: contentW / 2 - 24 },
      },
    });
    y = (doc as any).lastAutoTable.finalY + 3;

    const totalOrderQty =
      lots.length > 0
        ? lots.reduce((s, l) => s + (Number(l.quantity) || 0), 0)
        : items.reduce((s, it) => s + (Number(it.orderQty) || 0), 0);
    const sizeHeaders =
      lots.length > 0 ? ["Size", ...lots.map((l) => l.lotNo), "Total"] : ["Size", "All", "Total"];
    const sizeQtyRow =
      lots.length > 0
        ? ["Qty", ...lots.map((l) => String(l.quantity || 0)), String(totalOrderQty)]
        : ["Qty", String(totalOrderQty), String(totalOrderQty)];
    const sizePcsRow = sizeHeaders.map((_, idx) => (idx === 0 ? "Pcs" : ""));

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "grid",
      styles: { fontSize: 7.5, cellPadding: 1.6, halign: "center", textColor: [10, 14, 26], lineColor: [203, 213, 225] },
      headStyles: { fillColor: [241, 245, 249], textColor: [10, 14, 26], fontStyle: "bold" },
      head: [sizeHeaders],
      body: [sizeQtyRow, sizePcsRow],
    });
    y = (doc as any).lastAutoTable.finalY + 4;

    const BUNDLES_PER_PAGE = 100;
    const totalBundlePages = Math.max(1, Math.ceil(bundleSize / BUNDLES_PER_PAGE));

    for (let pageIdx = 0; pageIdx < totalBundlePages; pageIdx++) {
      if (pageIdx > 0) {
        doc.addPage();
        y = 12;
      }
      const startEntry = pageIdx * BUNDLES_PER_PAGE + 1;
      const endEntry = Math.min(bundleSize, (pageIdx + 1) * BUNDLES_PER_PAGE);
      const countOnPage = endEntry - startEntry + 1;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(
        totalBundlePages > 1
          ? `Bundle Details (Page ${pageIdx + 1} of ${totalBundlePages})`
          : "Bundle Details",
        margin,
        y
      );
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.text(`Entries ${startEntry}–${endEntry}`, pageW - margin, y, { align: "right" });
      y += 2;

      const rowsPerCol = Math.ceil(countOnPage / 4);
      const bundleBody: string[][] = [];
      for (let r = 0; r < rowsPerCol; r++) {
        const row: string[] = [];
        for (let c = 0; c < 4; c++) {
          const sr = startEntry + c * rowsPerCol + r;
          row.push(sr <= endEntry ? String(sr) : "", "", "");
        }
        bundleBody.push(row);
      }

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        theme: "grid",
        styles: { fontSize: 6.8, cellPadding: 1.1, textColor: [10, 14, 26], lineColor: [203, 213, 225] },
        headStyles: { fillColor: [241, 245, 249], textColor: [10, 14, 26], fontStyle: "bold", halign: "center" },
        head: [
          [
            "Sr.", "Bun. No.", "PCS.",
            "Sr.", "Bun. No.", "PCS.",
            "Sr.", "Bun. No.", "PCS.",
            "Sr.", "Bun. No.", "PCS.",
          ],
        ],
        body: bundleBody,
        columnStyles: {
          0: { halign: "center", cellWidth: 9 },
          3: { halign: "center", cellWidth: 9 },
          6: { halign: "center", cellWidth: 9 },
          9: { halign: "center", cellWidth: 9 },
        },
      });
      y = (doc as any).lastAutoTable.finalY + 5;
    }

    ensureSpace(24);
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageW - margin, y);
    y += 5;
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text("CHECKED BY", margin, y);
    doc.text("PREPARED BY", margin + 48, y);
    doc.text("ISSUED BY", margin + 96, y);
    doc.text("SIGNATURE", pageW - margin, y, { align: "right" });
    y += 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(10, 14, 26);
    doc.text(note.checkedBy || "-", margin, y);
    doc.text(note.preparedBy || "-", margin + 48, y);
    doc.text(note.issuedBy || "-", margin + 96, y);
    doc.text(`For ${companyName}`, pageW - margin, y, { align: "right" });

    doc.save(`MIN-Return-${(note.minNo || note.id).replaceAll("/", "-")}.pdf`);
    return;
  }

  // 1. Title
  const deptTitle = `${(note.department || "MATERIAL").toUpperCase()} ( MATERIAL ISSUE NOTE )`;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(10, 14, 26);
  doc.text(deptTitle, pageW / 2, y, { align: "center" });
  y += 3;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageW - margin, y);
  y += 5;

  // 2. Company Header (left) & MIN Meta (right)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(companyName, margin, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Date. ${fmtDate(note.issueDate)}`, pageW - margin, y, { align: "right" });

  let leftY = y + 4.5;
  if (companyAddress) {
    const addrLines = doc.splitTextToSize(companyAddress, contentW * 0.58);
    doc.text(addrLines, margin, leftY);
    leftY += addrLines.length * 3.5;
  }
  doc.setFont("helvetica", "bold");
  doc.text(`GSTN. ${companyGst}`, margin, leftY);
  leftY += 3.8;
  if (companyContact) {
    doc.setFont("helvetica", "normal");
    doc.text(`Contact. ${companyContact}`, margin, leftY);
    leftY += 3.8;
  }

  let rightY = y + 4;
  doc.setFont("helvetica", "bold");
  doc.text(`No. ${note.minNo || "-"}`, pageW - margin, rightY, { align: "right" });
  rightY += 4;
  doc.text(note.department || "-", pageW - margin, rightY, { align: "right" });
  rightY += 4;
  doc.setTextColor(106, 77, 29);
  doc.text(note.party?.partyName || note.partyName || "-", pageW - margin, rightY, {
    align: "right",
  });
  doc.setTextColor(10, 14, 26);

  y = Math.max(leftY, rightY) + 4;

  // 3. Lot / Product Summary Box
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.8, textColor: [10, 14, 26], lineColor: [203, 213, 225] },
    headStyles: { fillColor: [241, 245, 249], textColor: [10, 14, 26], fontStyle: "bold" },
    body: [
      ["SKU.", primaryLot?.productSku || primaryLot?.masterSku || "-", "Ref No.", note.refNo || "-"],
      ["LOT NO.", lots.length > 0 ? lots.map((l) => l.lotNo).join(", ") : "-", "Issue Date.", fmtDate(note.issueDate)],
      ["REMARKS.", note.remarks || "N/A", "Party.", note.party?.partyName || note.partyName || "-"],
    ],
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 22 },
      1: { cellWidth: contentW / 2 - 22 },
      2: { fontStyle: "bold", cellWidth: 22 },
      3: { cellWidth: contentW / 2 - 22 },
    },
  });
  y = (doc as any).lastAutoTable.finalY + 3;

  // Size / Lot Order Qty Table
  const lotRows =
    lots.length > 0
      ? lots.map((l) => [l.lotNo, String(l.quantity || 0), ""])
      : [["All", String(items.reduce((s, it) => s + (Number(it.orderQty) || 0), 0)), ""]];
  const totalLotQty =
    lots.length > 0
      ? lots.reduce((s, l) => s + (Number(l.quantity) || 0), 0)
      : items.reduce((s, it) => s + (Number(it.orderQty) || 0), 0);
  lotRows.push(["Total", String(totalLotQty), ""]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.6, textColor: [10, 14, 26], lineColor: [203, 213, 225] },
    headStyles: { fillColor: [241, 245, 249], textColor: [10, 14, 26], fontStyle: "bold" },
    head: [["Size / Lot.", "Order Qty.", "Cut Pcs."]],
    body: lotRows,
    columnStyles: {
      1: { halign: "right" },
      2: { halign: "right" },
    },
  });
  y = (doc as any).lastAutoTable.finalY + 5;

  // 4. Per-Material Sections (Taka Details + Layer Details)
  items.forEach((item) => {
    ensureSpace(45);
    const unit = item.unit || "Kg";
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(`MATERIAL SKU. ${item.materialName || item.sku}`, margin, y);
    doc.text(
      `ORDER QTY. ${Number(item.orderQty || 0).toFixed(2)} ${unit}`,
      pageW / 2 + 5,
      y
    );
    doc.text(
      `ISSUE QTY. ${Number(item.issueQty || 0).toFixed(2)} ${unit}`,
      pageW - margin,
      y,
      { align: "right" }
    );
    y += 3.5;

    doc.setFontSize(7.5);
    doc.text("Taka Details", margin, y);
    y += 1.5;

    const takas: MinTakaEntry[] = Array.isArray(item.takaDetails) ? item.takaDetails : [];
    const mid = Math.ceil(takas.length / 2);
    const leftTakas = takas.slice(0, mid);
    const rightTakas = takas.slice(mid);
    const maxRows = Math.max(1, leftTakas.length, rightTakas.length);

    const takaBody: string[][] = [];
    if (takas.length === 0) {
      takaBody.push(["-", "No taka entries recorded", "-", "", "", "", "", "", "", "", "", ""]);
    } else {
      for (let rIdx = 0; rIdx < maxRows; rIdx++) {
        const l = leftTakas[rIdx];
        const r = rightTakas[rIdx];
        takaBody.push([
          l ? String(rIdx + 1) : "",
          l ? l.takaNo : "",
          l ? Number(l.qty || 0).toFixed(2) : "",
          "",
          "",
          "",
          r ? String(mid + rIdx + 1) : "",
          r ? r.takaNo : "",
          r ? Number(r.qty || 0).toFixed(2) : "",
          "",
          "",
          "",
        ]);
      }
    }
    takaBody.push([
      "",
      "Total",
      Number(item.issueQty || 0).toFixed(2),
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

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "grid",
      styles: { fontSize: 6.8, cellPadding: 1.2, textColor: [10, 14, 26], lineColor: [203, 213, 225] },
      headStyles: { fillColor: [241, 245, 249], textColor: [10, 14, 26], fontStyle: "bold" },
      head: [
        [
          "Sr.",
          "Taka No",
          `Qty (${unit})`,
          "Palla",
          "Bal",
          "Remark",
          "Sr.",
          "Taka No",
          `Qty (${unit})`,
          "Palla",
          "Bal",
          "Remark",
        ],
      ],
      body: takaBody,
      columnStyles: {
        0: { halign: "center", cellWidth: 8 },
        2: { halign: "right" },
        6: { halign: "center", cellWidth: 8 },
        8: { halign: "right" },
      },
    });
    y = (doc as any).lastAutoTable.finalY + 3;

    // Layer Details Table
    ensureSpace(25);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "grid",
      styles: { fontSize: 6.2, cellPadding: 1.1, textColor: [10, 14, 26], lineColor: [203, 213, 225] },
      headStyles: { fillColor: [241, 245, 249], textColor: [10, 14, 26], fontStyle: "bold" },
      head: [
        [
          { content: "Layer details", colSpan: 6, styles: { halign: "left" } },
          { content: "Layer", colSpan: 3, styles: { halign: "center" } },
          { content: "Cutting", colSpan: 3, styles: { halign: "center" } },
          { content: "Shorting", colSpan: 3, styles: { halign: "center" } },
        ],
        [
          "Sr.",
          "Length",
          "Width",
          "Weight",
          "Layers",
          "Pcs",
          "Name",
          "Start",
          "Finish",
          "Name",
          "Start",
          "Finish",
          "Name",
          "Start",
          "Finish",
        ],
      ],
      body: [
        ["1", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["2", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["3", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
      ],
      columnStyles: {
        0: { halign: "center", cellWidth: 7 },
      },
    });
    y = (doc as any).lastAutoTable.finalY + 5;
  });

  // 5. Signatures & Thank You Footer
  ensureSpace(26);
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageW - margin, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text("CHECKED BY", margin, y);
  doc.text("PREPARED BY", margin + 48, y);
  doc.text("ISSUED BY", margin + 96, y);
  doc.text("SIGNATURE", pageW - margin, y, { align: "right" });

  y += 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(10, 14, 26);
  doc.text(note.checkedBy || "-", margin, y);
  doc.text(note.preparedBy || "-", margin + 48, y);
  doc.text(note.issuedBy || "-", margin + 96, y);
  doc.text(`For ${companyName}`, pageW - margin, y, { align: "right" });

  y += 7;
  doc.line(margin, y, pageW - margin, y);
  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "Thank you for your business! For any inquiries, please contact us at 8200705348 or netuorderos@gmail.com. Visit our website:",
    pageW / 2,
    y,
    { align: "center" }
  );
  y += 3.5;
  doc.text("netuorderos.io", pageW / 2, y, { align: "center" });

  doc.save(`MIN-${(note.minNo || note.id).replaceAll("/", "-")}.pdf`);
}
