import type { AmazonComparisonResult } from "../types";
import type { ZplLabelData } from "./clientMatcher";

export interface UnmatchedExcelOrder {
  source: "excel" | "batch";
  orderId: string;
  invoiceNo: string;
  trackingId: string;
  sku: string;
  shipToName: string;
  inCombined: boolean;
  inExcel: boolean;
}

export interface ExcelZplValidationResult {
  matchedExcelRows: Record<string, unknown>[];
  unmatchedOrders: UnmatchedExcelOrder[];
  totalExcelRows: number;
  matchedCount: number;
}

function normalizeId(val: unknown): string {
  return String(val ?? "")
    .trim()
    .toUpperCase();
}

function getRowField(
  row: Record<string, unknown>,
  candidates: string[]
): string {
  for (const key of candidates) {
    if (key in row && row[key] !== undefined && row[key] !== null) {
      const val = String(row[key]).trim();
      if (val) return val;
    }
  }
  const lowerMap = new Map<string, string>();
  for (const [k, v] of Object.entries(row)) {
    if (v !== undefined && v !== null) {
      lowerMap.set(k.trim().toLowerCase(), String(v).trim());
    }
  }
  for (const key of candidates) {
    const found = lowerMap.get(key.toLowerCase());
    if (found) return found;
  }
  return "";
}

function extractZplTokens(rawZpl: string): string[] {
  if (!rawZpl) return [];
  const decoded = rawZpl.replace(/_([0-9A-Fa-f]{2})/g, (_m, hex: string) =>
    String.fromCharCode(parseInt(hex, 16))
  );
  const tokens: string[] = [];
  const fdRegex = /\^FD([\s\S]*?)\^FS/gi;
  let match: RegExpExecArray | null;
  while ((match = fdRegex.exec(decoded)) !== null) {
    const text = match[1]
      .replace(/^(?:>[;:568])/, "")
      .replace(/\\&/g, " ")
      .trim();
    if (!text) continue;
    tokens.push(text.toUpperCase());
    for (const part of text.split(/[\s,]+/)) {
      const clean = part.trim();
      if (clean.length >= 4) {
        tokens.push(clean.toUpperCase());
      }
    }
  }
  return tokens;
}

/**
 * Validates combined matched PDF+ZPL orders against both the uploaded Excel rows
 * and combined ZPL labels.
 * - Matches each Excel Tracking ID against combined ZPL / matched Tracking IDs (AWB).
 * - If not found, cross-checks using Order ID (including ZPL label IDs like TnpVxv1Jz).
 */
export function validateExcelAgainstZpl(
  excelRows: Record<string, unknown>[],
  comparisonResults: AmazonComparisonResult[],
  zplLabels: ZplLabelData[]
): ExcelZplValidationResult {
  const zplByPage = new Map<number, ZplLabelData>();
  for (const lbl of zplLabels) {
    zplByPage.set(lbl.index, lbl);
  }

  // Combined ZPL sets (all ZPL labels)
  const allZplAwbs = new Set<string>();
  const allZplOrderIds = new Set<string>();
  const allZplRawTokens = new Set<string>();

  for (const lbl of zplLabels) {
    const awb = normalizeId(lbl.awb);
    if (awb) allZplAwbs.add(awb);
    const ord = normalizeId(lbl.orderNumber);
    if (ord) allZplOrderIds.add(ord);
    for (const tok of extractZplTokens(lbl.rawZpl)) {
      allZplRawTokens.add(tok);
    }
  }

  // Combined matched PDF+ZPL sets (strictly MATCHED orders)
  const matchedResults = comparisonResults.filter((item) => item.isMatch);
  const matchedAwbs = new Set<string>();
  const matchedOrderIds = new Set<string>();
  const matchedRawTokens = new Set<string>();

  const matchedItemKeys = matchedResults.map((item) => {
    const awb = normalizeId(item.awb);
    if (awb) matchedAwbs.add(awb);
    const ord = normalizeId(item.orderNumber);
    if (ord) matchedOrderIds.add(ord);

    const lbl = item.zplPage ? zplByPage.get(item.zplPage) : undefined;
    const rawTokens = lbl ? extractZplTokens(lbl.rawZpl) : [];
    for (const tok of rawTokens) {
      matchedRawTokens.add(tok);
    }

    return {
      item,
      awb,
      ord,
      tokenSet: new Set<string>(rawTokens),
    };
  });

  const matchedExcelRows: Record<string, unknown>[] = [];
  const unmatchedOrders: UnmatchedExcelOrder[] = [];
  const matchedCombinedIndices = new Set<number>();

  const trackingCandidates = [
    "Tracking ID",
    "Tracking Id",
    "TrackingID",
    "AWB",
    "AWB#",
    "AWB Number",
    "Tracking Number",
  ];
  const orderIdCandidates = ["Order ID", "Order Id", "OrderID"];
  const invoiceCandidates = [
    "Invoice No",
    "Invoice No.",
    "Invoice Number",
    "Invoice #",
    "INVOICE#",
    "Invoice",
  ];
  const skuCandidates = ["SKU", "Sku"];
  const shipToCandidates = ["Ship To Name", "Customer Name"];

  // Lookup any known invoice number by AWB or Order ID across all comparison results & ZPL labels
  const invoiceByAwb = new Map<string, string>();
  const invoiceByOrderId = new Map<string, string>();
  for (const r of comparisonResults) {
    const invNo = r.zplInvoice || r.pdfInvoice;
    if (invNo) {
      if (r.awb) invoiceByAwb.set(normalizeId(r.awb), invNo);
      if (r.orderNumber) invoiceByOrderId.set(normalizeId(r.orderNumber), invNo);
    }
  }
  for (const lbl of zplLabels) {
    if (lbl.invoiceNumber) {
      if (lbl.awb && !invoiceByAwb.has(normalizeId(lbl.awb))) {
        invoiceByAwb.set(normalizeId(lbl.awb), lbl.invoiceNumber);
      }
      if (lbl.orderNumber && !invoiceByOrderId.has(normalizeId(lbl.orderNumber))) {
        invoiceByOrderId.set(normalizeId(lbl.orderNumber), lbl.invoiceNumber);
      }
    }
  }

  for (const row of excelRows) {
    const trackingId = getRowField(row, trackingCandidates);
    const orderId = getRowField(row, orderIdCandidates);
    const excelInvoiceNo = getRowField(row, invoiceCandidates);
    const sku = getRowField(row, skuCandidates);
    const shipToName = getRowField(row, shipToCandidates);

    const normTracking = normalizeId(trackingId);
    const normOrderId = normalizeId(orderId);

    // 1. Primary match: Excel Tracking ID vs Combined ZPL Tracking ID (AWB)
    const matchedByTracking =
      Boolean(normTracking) &&
      (matchedAwbs.has(normTracking) || allZplAwbs.has(normTracking));

    // 2. Fallback cross-check: Excel Order ID vs Combined ZPL / Matched Order ID
    const matchedByOrderId =
      !matchedByTracking &&
      Boolean(normOrderId) &&
      (matchedOrderIds.has(normOrderId) ||
        matchedRawTokens.has(normOrderId) ||
        allZplOrderIds.has(normOrderId) ||
        allZplRawTokens.has(normOrderId));

    if (matchedByTracking || matchedByOrderId) {
      matchedExcelRows.push(row);

      // Mark corresponding combined matched order(s) as verified by Excel
      matchedItemKeys.forEach((entry, idx) => {
        if (
          (normTracking && entry.awb === normTracking) ||
          (normOrderId &&
            (entry.ord === normOrderId || entry.tokenSet.has(normOrderId)))
        ) {
          matchedCombinedIndices.add(idx);
        }
      });
    } else {
      const resolvedInvoice =
        excelInvoiceNo ||
        (normTracking ? invoiceByAwb.get(normTracking) : "") ||
        (normOrderId ? invoiceByOrderId.get(normOrderId) : "") ||
        "-";

      unmatchedOrders.push({
        source: "excel",
        orderId: orderId || "-",
        invoiceNo: resolvedInvoice,
        trackingId: trackingId || "-",
        sku: sku || "-",
        shipToName: shipToName || "-",
        inCombined: false,
        inExcel: true,
      });
    }
  }

  // Also flag any combined matched PDF+ZPL orders missing from the Excel file
  matchedItemKeys.forEach((entry, idx) => {
    if (!matchedCombinedIndices.has(idx)) {
      unmatchedOrders.push({
        source: "batch",
        orderId: entry.item.orderNumber || "-",
        invoiceNo: entry.item.zplInvoice || entry.item.pdfInvoice || "-",
        trackingId: entry.item.awb || "-",
        sku: entry.item.sellerSku || entry.item.asin || "-",
        shipToName: entry.item.customer || "-",
        inCombined: true,
        inExcel: false,
      });
    }
  });

  return {
    matchedExcelRows,
    unmatchedOrders,
    totalExcelRows: excelRows.length,
    matchedCount: matchedExcelRows.length,
  };
}
