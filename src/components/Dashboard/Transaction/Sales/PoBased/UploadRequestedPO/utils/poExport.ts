import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import type { RequestedPO, RequestedPOItem } from "../types/requestedPo.types";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function pickRawValue(item: RequestedPOItem, ...candidates: string[]): unknown {
  const raw = item.rawData;
  if (raw && typeof raw === "object") {
    for (const key of candidates) {
      if (raw[key] !== undefined && raw[key] !== null && raw[key] !== "") {
        return raw[key];
      }
    }
    const lowerMap = new Map<string, unknown>();
    for (const [k, v] of Object.entries(raw)) {
      lowerMap.set(k.toLowerCase().replace(/[^a-z0-9]/g, ""), v);
    }
    for (const key of candidates) {
      const norm = key.toLowerCase().replace(/[^a-z0-9]/g, "");
      const found = lowerMap.get(norm);
      if (found !== undefined && found !== null && found !== "") {
        return found;
      }
    }
  }
  const itemRecord = item as Record<string, unknown>;
  for (const key of candidates) {
    const val = itemRecord[key];
    if (val !== undefined && val !== null && val !== "") {
      return val;
    }
  }
  return undefined;
}

function toNumber(val: unknown, fallback = 0): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : fallback;
  if (val === undefined || val === null || val === "") return fallback;
  const cleaned = String(val).replace(/[^0-9.-]/g, "").trim();
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function formatAmazonDate(val: unknown): string {
  if (!val) return "";
  const str = String(val).trim();
  if (!str) return "";
  // Already DD-MMM-YYYY
  if (/^\d{2}-[A-Za-z]{3}-\d{4}$/.test(str)) return str;

  // Handle DD/MM/YYYY
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const dd = Number(dmy[1]);
    const mm = Number(dmy[2]);
    const yyyy = Number(dmy[3]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${String(dd).padStart(2, "0")}-${MONTHS_SHORT[mm - 1]}-${yyyy}`;
    }
  }

  const dt = new Date(str);
  if (!Number.isNaN(dt.getTime())) {
    const dd = String(dt.getDate()).padStart(2, "0");
    const mmm = MONTHS_SHORT[dt.getMonth()];
    const yyyy = dt.getFullYear();
    return `${dd}-${mmm}-${yyyy}`;
  }
  return str;
}

function formatValidWindowDate(part: string): string {
  const trimmed = part.trim();
  if (!trimmed) return "";
  if (/^\d{2}-[A-Za-z]{3}-\d{4}$/.test(trimmed)) return trimmed;
  if (/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(trimmed)) return formatAmazonDate(trimmed);
  const dt = new Date(trimmed);
  return Number.isNaN(dt.getTime()) ? "" : formatAmazonDate(trimmed);
}

function parseWindowRange(val: unknown): { start: string; end: string } {
  if (!val) return { start: "", end: "" };
  const str = String(val).trim();
  if (!str) return { start: "", end: "" };

  // Amazon SP-API uses "start--end" (ISO-8601 interval), also support " - ", " to ", or "/"
  const parts = str.includes("--")
    ? str.split("--")
    : str.includes(" to ")
      ? str.split(" to ")
      : str.includes(" - ")
        ? str.split(" - ")
        : str.includes("/") && !/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)
          ? str.split("/")
          : [str];

  const start = parts[0] ? formatValidWindowDate(parts[0]) : "";
  const end = parts[1] ? formatValidWindowDate(parts[1]) : "";
  return { start, end };
}

function formatFileDate(val?: string): string {
  if (val) {
    const dt = new Date(val);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const d = String(dt.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

const HEADERS = [
  "PO",
  "Vendor code",
  "Order date",
  "Status",
  "Product name",
  "ASIN",
  "External ID type",
  "External ID",
  "Model number",
  "Merchant SKU",
  "Catalog number",
  "Availability",
  "Requested quantity",
  "Accepted quantity",
  "ASN quantity",
  "Received quantity",
  "Cancelled quantity",
  "Remaining quantity",
  "Ship-to location",
  "Window start",
  "Window end",
  "Case size",
  "Cost",
  "Currency",
  "Total requested cost",
  "Total accepted cost",
  "Total received cost",
  "Total cancelled cost",
  "Expected date",
  "Freight terms",
  "Consolidation ID",
  "Cancellation deadline",
];

// Editable columns (white background): L (12: Availability), N (14: Accepted quantity), AC (29: Expected date)
const EDITABLE_COL_INDICES = new Set([12, 14, 29]);

const COLUMN_WIDTHS = [
  13, 13, 14, 15, 42, 14, 15, 24, 24, 16, 16, 28, 17, 17, 14, 16, 17, 17, 16, 14,
  14, 11, 12, 11, 20, 19, 19, 19, 14, 14, 16, 20,
];

export async function exportPOItemSheet(po: RequestedPO): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "OrderOS";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Line Items", {
    views: [{ state: "frozen", xSplit: 1, ySplit: 1 }],
  });

  // Header row
  const headerRow = sheet.addRow(HEADERS);
  headerRow.height = 30;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF000000" } };
    cell.alignment = { vertical: "bottom", horizontal: "left", wrapText: true };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFFFFFF" },
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FFBFBFBF" } },
      left: { style: "thin", color: { argb: "FFBFBFBF" } },
      bottom: { style: "medium", color: { argb: "FF808080" } },
      right: { style: "thin", color: { argb: "FFBFBFBF" } },
    };
  });

  COLUMN_WIDTHS.forEach((w, idx) => {
    sheet.getColumn(idx + 1).width = w;
  });

  const defaultOrderDate = formatAmazonDate(po.poDate);
  const items = Array.isArray(po.items) ? po.items : [];

  const greyFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFD9D9D9" },
  };
  const whiteFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFFFFF" },
  };
  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFB4B4B4" } },
    left: { style: "thin", color: { argb: "FFB4B4B4" } },
    bottom: { style: "thin", color: { argb: "FFB4B4B4" } },
    right: { style: "thin", color: { argb: "FFB4B4B4" } },
  };

  for (const item of items) {
    const requestedQty = toNumber(
      pickRawValue(item, "Requested quantity", "requestedQuantity", "initialQuantity", "Order units"),
      item.initialQuantity ?? item.quantity ?? 0
    );
    const acceptedQty = 0;
    const asnQty = toNumber(pickRawValue(item, "ASN quantity", "asnQuantity"), 0);
    const receivedQty = toNumber(pickRawValue(item, "Received quantity", "receivedQuantity"), 0);
    const cancelledQty = toNumber(
      pickRawValue(item, "Cancelled quantity", "cancelledQuantity"),
      item.rejectedQuantity ?? 0
    );
    const remainingQty = toNumber(pickRawValue(item, "Remaining quantity", "remainingQuantity"), 0);

    const caseSize = toNumber(
      pickRawValue(item, "Case size", "caseSize", "Pack size", "packSize"),
      1
    );
    const cost = toNumber(
      pickRawValue(item, "Cost", "cost", "Unit cost", "unitPrice"),
      item.unitPrice ?? 0
    );

    const totalReqCost = toNumber(
      pickRawValue(item, "Total requested cost", "totalRequestedCost"),
      cost * requestedQty
    );
    const totalAccCost = toNumber(
      pickRawValue(item, "Total accepted cost", "totalAcceptedCost"),
      cost * acceptedQty
    );
    const totalRecCost = toNumber(
      pickRawValue(item, "Total received cost", "totalReceivedCost"),
      cost * receivedQty
    );
    const totalCanCost = toNumber(
      pickRawValue(item, "Total cancelled cost", "totalCancelledCost"),
      cost * cancelledQty
    );

    const availability = String(
      pickRawValue(item, "Availability", "availability") ||
        (acceptedQty > 0 ? "AC - Accepted: In stock" : "OS - Cancelled: Out of stock")
    );

    const deliveryWindow = parseWindowRange(
      pickRawValue(item, "Delivery window", "deliveryWindow")
    );
    const shipWindow = parseWindowRange(pickRawValue(item, "Ship window", "shipWindow"));

    const orderDate =
      formatAmazonDate(pickRawValue(item, "Order date", "orderDate")) || defaultOrderDate;
    const windowStart =
      formatAmazonDate(pickRawValue(item, "Window start", "windowStart")) ||
      deliveryWindow.start ||
      shipWindow.start ||
      orderDate;
    const windowEnd =
      formatAmazonDate(pickRawValue(item, "Window end", "windowEnd")) ||
      deliveryWindow.end ||
      shipWindow.end;
    const expectedDate =
      formatAmazonDate(pickRawValue(item, "Expected date", "expectedDate")) || windowEnd;

    const rowValues = [
      String(pickRawValue(item, "PO", "poNumber") || po.poNumber || ""),
      String(pickRawValue(item, "Vendor code", "vendorCode") || po.vendorCode || ""),
      orderDate,
      String(pickRawValue(item, "Status", "status") || po.amazonState || po.status || "Unconfirmed"),
      String(
        pickRawValue(
          item,
          "Amazon product name",
          "amazonProductName",
          "Product name",
          "productName",
          "Title",
          "title",
          "Product"
        ) ||
          item.productTitle ||
          ""
      ),
      String(pickRawValue(item, "ASIN", "asin") || item.asin || ""),
      String(pickRawValue(item, "External ID type", "externalIdType") || "SKU"),
      String(
        pickRawValue(item, "External ID", "externalId", "Vendor SKU", "vendorSku", "SKU") ||
          item.sku ||
          ""
      ),
      String(pickRawValue(item, "Model number", "modelNumber") || item.sku || ""),
      String(pickRawValue(item, "Merchant SKU", "merchantSku") || ""),
      String(pickRawValue(item, "Catalog number", "catalogNumber") || ""),
      availability,
      requestedQty,
      acceptedQty,
      asnQty,
      receivedQty,
      cancelledQty,
      remainingQty,
      String(
        pickRawValue(item, "Ship-to location", "shipToLocation", "Warehouse") ||
          po.storeName ||
          ""
      ),
      windowStart,
      windowEnd,
      caseSize,
      cost,
      String(pickRawValue(item, "Currency", "currency") || "INR"),
      totalReqCost,
      totalAccCost,
      totalRecCost,
      totalCanCost,
      expectedDate,
      String(pickRawValue(item, "Freight terms", "freightTerms") || "Prepaid"),
      String(pickRawValue(item, "Consolidation ID", "consolidationId") || ""),
      formatAmazonDate(pickRawValue(item, "Cancellation deadline", "cancellationDeadline")),
    ];

    const row = sheet.addRow(rowValues);
    row.height = 18;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.font = { name: "Calibri", size: 10, color: { argb: "FF000000" } };
      cell.fill = EDITABLE_COL_INDICES.has(colNumber) ? whiteFill : greyFill;
      cell.border = thinBorder;

      // Right-align numeric & date columns; format costs with 2 decimals
      if (colNumber >= 13 && colNumber <= 18) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "0";
      } else if (colNumber === 22) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "0";
      } else if (colNumber === 23 || (colNumber >= 25 && colNumber <= 28)) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "0.00";
      } else if (colNumber === 3 || colNumber === 20 || colNumber === 21 || colNumber === 29) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }

      if (colNumber === 12) {
        cell.dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: [
            '"AC - Accepted: In stock,CA - Cancelled: Not yet available,OS - Cancelled: Out of stock,R2 - Cancelled: Invalid product information,CP - Discontinued: Obsolete"',
          ],
        };
      }
    });
  }

  // Second tab: Instructions (matching Amazon POItemExport workbook structure)
  const instSheet = workbook.addWorksheet("Instructions");
  instSheet.getColumn(1).width = 28;
  instSheet.getColumn(2).width = 75;
  instSheet.addRow(["Field / Column", "Instructions"]).font = { bold: true };
  instSheet.addRow(["White cells", "Editable fields (Availability, Accepted quantity, Expected date)."]);
  instSheet.addRow(["Grey cells", "Read-only PO reference fields from Amazon / OrderOS."]);
  instSheet.addRow(["AC - Accepted: In stock", "Item accepted for fulfillment with Accepted quantity > 0."]);
  instSheet.addRow(["OS - Cancelled: Out of stock", "Item cancelled / out of stock with Accepted quantity = 0."]);

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const dateTag = formatFileDate(po.poDate || po.createdAt);
  saveAs(blob, `POItemExport_${dateTag}.xlsx`);
}
