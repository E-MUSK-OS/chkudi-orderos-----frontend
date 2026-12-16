export type AmazonOrderType = "single_quantity" | "multiple_asin" | "multiple_pieces";

export interface AmazonComparisonResult {
  index: number;
  isMatch: boolean;
  zplInvoice: string;
  pdfInvoice: string;
  asin?: string;
  sellerSku?: string;
  formattedLabelSku?: string;
  orderNumber: string;
  awb: string;
  customer: string;
  amount: string;
  date: string;
  pdfPages: number[];
  zplPage: number;
  orderType?: AmazonOrderType;
  totalQuantity?: number;
  asinsCount?: number;
  combinedPages?: number[];
  items?: { asin: string; sku: string; qty: number }[];
  wrongPack?: boolean;
}

export interface AmazonOrderSummary {
  id?: string;
  batchId?: string;
  batchSessionId?: string;
  printedIndices?: number[];
  printedCount?: number;
  printedOrderIds?: string[];
  printedAwbs?: string[];
  createdAt?: string;
  totalZplLabels: number;
  totalPdfOrders: number;
  totalPdfPages: number;
  matchedCount: number;
  mismatchCount: number;
  matchPercentage: number;
  isAllMatched: boolean;
  processedAt: string;
  zplFileName: string;
  pdfFileName: string;
  unmatchedPdfPagesCount?: number;
  unmatchedZplPagesCount?: number;
}

export interface AmazonProcessFiles {
  convertedZplPdfBase64: string;
  combinedPdfBase64: string;
  originalPdfBase64: string;
  unmatchedPdfBase64?: string;
  unmatchedZplBase64?: string;
}

export interface AmazonProcessResponse {
  success: boolean;
  summary: AmazonOrderSummary;
  results: AmazonComparisonResult[];
  files: AmazonProcessFiles;
}

