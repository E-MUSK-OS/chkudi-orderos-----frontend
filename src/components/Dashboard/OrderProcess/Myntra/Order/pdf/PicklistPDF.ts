import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import JsBarcode from "jsbarcode";

import type { Order } from "../types";
import type { PicklistResult } from "../utils/generatePicklist";

export interface PicklistLineRow {
  binBarcode: string;
  myntraSkuCode: string;
  sellerSkuCode: string;
  productDescription: string;
  quantity: number;
  expiryDates: string;
}

export const extractPicklistLineRows = (
  groupOrders: Order[]
): PicklistLineRow[] => {
  const rows: PicklistLineRow[] = [];

  for (const o of groupOrders) {
    const rawEntries = Array.isArray(o.rawPayload?.orderLineEntries)
      ? (o.rawPayload.orderLineEntries as Array<Record<string, unknown>>)
      : [];
    const lineItems =
      rawEntries.length > 0
        ? rawEntries
        : ((o.orderLineIds || []) as Array<Record<string, unknown>>);

    if (lineItems.length > 0) {
      for (let idx = 0; idx < lineItems.length; idx++) {
        const line = lineItems[idx] || {};
        const lineQty = Number(line.quantity ?? line.qty);
        const qty =
          Number.isFinite(lineQty) && lineQty > 0
            ? lineQty
            : lineItems.length === 1
              ? Math.max(1, Number(o.quantity) || 1)
              : 1;

        rows.push({
          binBarcode: String(line.binBarcode || "N/A"),
          myntraSkuCode: String(
            line.myntraSkuCode ||
              line.skuId ||
              line.myntraSku ||
              line.skuCode ||
              line.sku ||
              o.sku ||
              "N/A"
          ),
          sellerSkuCode: String(
            line.sellerSkuCode || line.skuCode || line.sku || o.sku || "N/A"
          ),
          productDescription: String(
            line.productDescription ||
              line.productName ||
              line.itemName ||
              line.styleName ||
              line.title ||
              line.description ||
              "N/A"
          ),
          quantity: qty,
          expiryDates: String(line.expiryDates || line.expiryDate || "N/A"),
        });
      }
    } else {
      rows.push({
        binBarcode: "N/A",
        myntraSkuCode: o.sku || "N/A",
        sellerSkuCode: o.sku || "N/A",
        productDescription: "N/A",
        quantity: Math.max(1, Number(o.quantity) || 1),
        expiryDates: "N/A",
      });
    }
  }

  return rows;
};

const formatGeneratedTimestamp = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hours24 = date.getHours();
  const ampm = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  const mins = pad(date.getMinutes());
  const secs = pad(date.getSeconds());
  return `${yyyy}-${mm}-${dd} ${pad(hours12)}:${mins}:${secs} ${ampm}`;
};

const createBarcodeDataUrl = (value: string): string | null => {
  if (typeof document === "undefined") return null;
  try {
    const canvas = document.createElement("canvas");
    JsBarcode(canvas, value, {
      format: "CODE128",
      displayValue: false,
      margin: 0,
      width: 2,
      height: 55,
      background: "#ffffff",
      lineColor: "#000000",
    });
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
};

export const downloadMyntraRowPicklistPDF = (groupOrders: Order[]) => {
  if (groupOrders.length === 0) return;

  const picklistId = String(
    groupOrders[0]?.picklistId ||
      groupOrders[0]?.packetId ||
      groupOrders[0]?.orderId ||
      "PICKLIST"
  ).trim();

  const hasSingle = groupOrders.some((o) => (Number(o.quantity) || 1) <= 1);
  const hasMulti = groupOrders.some((o) => (Number(o.quantity) || 1) > 1);
  const picklistType =
    (hasSingle && hasMulti) || groupOrders.length > 1
      ? "SINGLE + MULTI"
      : hasMulti
        ? "MULTI"
        : "SINGLE";

  const storeName = String(groupOrders[0]?.store || "MYNTRA")
    .trim()
    .toUpperCase();
  const generatedOn = formatGeneratedTimestamp(new Date());

  const rows = extractPicklistLineRows(groupOrders);
  const totalQuantity = rows.reduce((sum, r) => sum + r.quantity, 0);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const leftMargin = 15;
  const rightMargin = 15;
  const contentWidth = PAGE_WIDTH - leftMargin - rightMargin; // 180mm

  const barcodeUrl = createBarcodeDataUrl(picklistId);
  if (barcodeUrl) {
    doc.addImage(barcodeUrl, "PNG", leftMargin, 16, 40, 12);
  }

  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text(`Picklist: ${picklistId}`, leftMargin, 32);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Picklist type: ${picklistType}`, leftMargin, 41);
  doc.text(`Store: ${storeName}`, leftMargin, 46.5);
  doc.text(`Generated on: ${generatedOn}`, leftMargin, 52);

  autoTable(doc, {
    startY: 59,
    margin: { left: leftMargin, right: rightMargin },
    tableWidth: contentWidth,
    head: [
      [
        "Myntra Sku Code",
        "Seller Sku Code",
        "Product Description",
        "Quantity",
        "Expiry Dates",
      ],
    ],
    body: rows.map((r) => [
      r.myntraSkuCode,
      r.sellerSkuCode,
      r.productDescription,
      String(r.quantity),
      r.expiryDates,
    ]),
    theme: "plain",
    styles: {
      font: "helvetica",
      fontSize: 9,
      textColor: [0, 0, 0],
      cellPadding: { top: 3.5, bottom: 3.5, left: 2, right: 2 },
      valign: "middle",
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [217, 217, 217],
      textColor: [0, 0, 0],
      fontStyle: "bold",
      fontSize: 9.5,
      cellPadding: { top: 3, bottom: 3, left: 2, right: 2 },
    },
    columnStyles: {
      0: { cellWidth: 40, halign: "left" },
      1: { cellWidth: 34, halign: "left" },
      2: { cellWidth: 58, halign: "left" },
      3: { cellWidth: 22, halign: "right" },
      4: { cellWidth: 26, halign: "right" },
    },
    didParseCell: (data) => {
      if (data.section === "head") {
        data.cell.styles.halign = data.column.index >= 3 ? "right" : "left";
      }
    },
    didDrawCell: (data) => {
      if (data.section === "head" && data.column.index < 4) {
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.5);
        const x = data.cell.x + data.cell.width;
        doc.line(x, data.cell.y, x, data.cell.y + data.cell.height);
      }
    },
  });

  const lastTable = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable;
  let summaryY = (lastTable?.finalY ?? 80) + 1.5;

  if (summaryY + 12 > PAGE_HEIGHT - 12) {
    doc.addPage();
    summaryY = 20;
  }

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.line(leftMargin, summaryY, PAGE_WIDTH - rightMargin, summaryY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("Total Quantity", leftMargin + 0.5, summaryY + 5.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    String(totalQuantity),
    PAGE_WIDTH - rightMargin - 2,
    summaryY + 5.5,
    { align: "right" }
  );

  doc.line(leftMargin, summaryY + 8.5, PAGE_WIDTH - rightMargin, summaryY + 8.5);

  doc.save(`Picklist_${picklistId}.pdf`);
};

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;

const MARGIN = 10;

const HEADER_HEIGHT = 42;
const FOOTER_HEIGHT = 10;

const COLUMN_GAP = 8;

const TABLE_WIDTH = 91;

const LEFT_X = MARGIN;
const RIGHT_X = LEFT_X + TABLE_WIDTH + COLUMN_GAP;

const MAX_ROWS_PER_COLUMN = 35;
const ITEMS_PER_PAGE = MAX_ROWS_PER_COLUMN * 2;

export const downloadPicklistPDF = (picklist: PicklistResult) => {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const now = new Date();

  const formattedDate = now.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const picklistNo = `PL${Date.now()}`;

  const drawHeader = (page: number) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    // doc.text("ORDER PROCESS", 10, 12);

    doc.setFontSize(20);
    doc.text("PICKLIST", PAGE_WIDTH / 2, 15, {
      align: "center",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);

    doc.text(`Picklist No : ${picklistNo}`, 10, 22);

    doc.text(`Generated : ${formattedDate}`, 10, 28);

    doc.text(`Total SKU : ${picklist.items.length}`, 145, 22);

    doc.text(`Total Qty : ${picklist.totalQuantity}`, 145, 28);

    doc.text(`Page : ${page}`, 145, 34);

    doc.setDrawColor(180);

    doc.line(MARGIN, HEADER_HEIGHT, PAGE_WIDTH - MARGIN, HEADER_HEIGHT);
  };

  const drawFooter = (page: number) => {
    doc.setDrawColor(180);

    doc.line(
      MARGIN,
      PAGE_HEIGHT - FOOTER_HEIGHT,
      PAGE_WIDTH - MARGIN,
      PAGE_HEIGHT - FOOTER_HEIGHT,
    );

    doc.setFontSize(9);

    // doc.text(
    //   "Generated by Order Process",
    //   MARGIN,
    //   PAGE_HEIGHT - 4,
    // );

    doc.text(
      `Warehouse Picklist | Page ${page}`,
      PAGE_WIDTH - MARGIN,
      PAGE_HEIGHT - 4,
      {
        align: "right",
      },
    );
  };

  const pages: PicklistResult["items"][] = [];

  for (let i = 0; i < picklist.items.length; i += ITEMS_PER_PAGE) {
    pages.push(picklist.items.slice(i, i + ITEMS_PER_PAGE));
  }
  pages.forEach((pageItems, pageIndex) => {
    if (pageIndex > 0) {
      doc.addPage();
    }

    drawHeader(pageIndex + 1);
    drawFooter(pageIndex + 1);

    const leftItems = pageItems.slice(0, MAX_ROWS_PER_COLUMN);

    const rightItems = pageItems.slice(MAX_ROWS_PER_COLUMN, ITEMS_PER_PAGE);

    autoTable(doc, {
      startY: HEADER_HEIGHT + 4,

      margin: {
        left: LEFT_X,
      },

      tableWidth: TABLE_WIDTH,

      head: [["SKU", "Qty"]],

      body: leftItems.map((item) => [item.sku, item.quantity.toString()]),

      styles: {
        fontSize: 9,
        cellPadding: 2,
        lineWidth: 0.1,
      },

      headStyles: {
        fillColor: [0, 0, 0],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },

      bodyStyles: {
        halign: "center",
      },

      theme: "grid",
    });

    autoTable(doc, {
      startY: HEADER_HEIGHT + 4,

      margin: {
        left: RIGHT_X,
      },

      tableWidth: TABLE_WIDTH,

      head: [["SKU", "Qty"]],

      body: rightItems.map((item) => [item.sku, item.quantity.toString()]),

      styles: {
        fontSize: 9,
        cellPadding: 2,
        lineWidth: 0.1,
      },

      headStyles: {
        fillColor: [0, 0, 0],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },

      bodyStyles: {
        halign: "center",
      },

      theme: "grid",
    });

    // if (pageIndex === pages.length - 1) {
    //   const finalY =
    //     Math.max(
    //       (doc as any).lastAutoTable.finalY,
    //       HEADER_HEIGHT + 4,
    //     ) + 8;

    //   autoTable(doc, {
    //     startY: finalY,

    //     margin: {
    //       left: MARGIN,
    //     },

    //     tableWidth: PAGE_WIDTH - MARGIN * 2,

    //     head: [["Summary", "Value"]],

    //     body: [
    //       [
    //         "Total SKU",
    //         picklist.items.length.toString(),
    //       ],
    //       [
    //         "Total Quantity",
    //         picklist.totalQuantity.toString(),
    //       ],
    //     ],

    //     styles: {
    //       fontSize: 10,
    //       cellPadding: 3,
    //     },

    //     headStyles: {
    //       fillColor: [232, 193, 109],
    //       textColor: [0, 0, 0],
    //       fontStyle: "bold",
    //     },

    //     theme: "grid",
    //   });
    // }
  });

  doc.save(`Picklist_${picklistNo}_${now.toISOString().slice(0, 10)}.pdf`);
};
