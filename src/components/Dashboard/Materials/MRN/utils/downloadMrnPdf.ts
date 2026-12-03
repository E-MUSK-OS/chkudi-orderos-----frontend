import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import type { MaterialReturnNote } from "../types/mrn.types";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

export function downloadMrnPdf(
  note: MaterialReturnNote,
  company?: Company | null
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 10;
  let y = 12;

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

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(10, 14, 26);
  doc.text("MATERIAL RETURN NOTE ( MRN )", pageW / 2, y, { align: "center" });
  y += 6;

  doc.setDrawColor(210, 210, 210);
  doc.line(margin, y, pageW - margin, y);
  y += 5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(companyName.toUpperCase(), margin, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Date: ${fmtDate(note.returnDate)}`, pageW - margin, y, { align: "right" });
  y += 4.5;

  if (companyAddress) {
    doc.text(companyAddress, margin, y, { maxWidth: 110 });
  }
  doc.setFont("helvetica", "bold");
  doc.text(`No: ${note.mrnNo}`, pageW - margin, y, { align: "right" });
  y += 4.5;

  doc.setFont("helvetica", "normal");
  doc.text(`GSTN: ${companyGst}`, margin, y);
  doc.text(`Department: ${note.department || "-"}`, pageW - margin, y, {
    align: "right",
  });
  y += 4.5;

  doc.text(
    `Party: ${note.party?.partyName || note.partyName || "-"}`,
    pageW - margin,
    y,
    { align: "right" }
  );
  y += 6;

  const items = Array.isArray(note.items) ? note.items : [];
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: {
      fontSize: 8,
      cellPadding: 2,
      textColor: [10, 14, 26],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [254, 250, 238],
      textColor: [106, 77, 29],
      fontStyle: "bold",
    },
    head: [
      [
        "Sr.",
        "Material / Service",
        "Issued Qty",
        "Return Qty",
        "Rate",
        "Amount",
        "Width",
        "GSM",
      ],
    ],
    body: items.map((it, idx) => [
      String(idx + 1),
      it.materialName || it.sku,
      `${(Number(it.issuedQty) || 0).toFixed(2)} ${it.unit || "KG"}`,
      `${(Number(it.returnQty) || 0).toFixed(2)} ${it.unit || "KG"}`,
      (Number(it.rate) || 0).toFixed(2),
      `Rs. ${(Number(it.amount) || 0).toFixed(2)}`,
      String(it.width || 0),
      String(it.gsm || 0),
    ]),
    foot: [
      [
        "",
        "Total",
        "",
        (Number(note.totalReturnQty) || 0).toFixed(2),
        "",
        `Rs. ${(Number(note.totalAmount) || 0).toFixed(2)}`,
        "",
        "",
      ],
    ],
    footStyles: {
      fillColor: [254, 250, 238],
      textColor: [10, 14, 26],
      fontStyle: "bold",
    },
  });

  const finalY = Math.min(((doc as any).lastAutoTable?.finalY || y + 30) + 16, pageH - 22);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(`Checked By: ${note.checkedBy || "-"}`, margin, finalY);
  doc.text(`Prepared By: ${note.preparedBy || "-"}`, pageW / 2 - 15, finalY);
  doc.text(`For ${companyName}`, pageW - margin, finalY, { align: "right" });

  const safeName = (note.mrnNo || "MRN").replace(/[\\/]/g, "-");
  doc.save(`${safeName}.pdf`);
}
