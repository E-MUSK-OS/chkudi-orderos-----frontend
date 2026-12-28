import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export type ReportMarketplace = "amazon";

export type AccountReportType =
  | "remuneration-salary"
  | "tally-export"
  | "profit-loss"
  | "purchase-report"
  | "sales-report";

export interface ReportAccountOption {
  id: string;
  sellerName: string;
  displayName?: string | null;
  sellerCode: string;
}

export interface AmazonReportAnalytics {
  top8Skus: {
    sellerSku: string;
    asin: string;
    masterSku: string;
    category: string;
    ordersCount: number;
    scannedCount: number;
    pendingCount: number;
    sharePct: number;
  }[];
  categoryShare: {
    category: string;
    ordersCount: number;
    sharePct: number;
  }[];
  dailyTop5: {
    dates: string[];
    series: {
      sellerSku: string;
      counts: number[]; 
    }[];
  };
  rankMovers: {
    sellerSku: string;
    subtitle: string;
    currentRank: number;
    prevRank: number;
    rankDelta: number;
  }[];
}

export interface PurchaseReportPartyGroup {
  partyName: string;
  count: number;
  qty: number;
  taxableAmount: number;
  sgst: number;
  cgst: number;
  igst: number;
  gstAmount?: number;
  debitNoteAmount?: number;
  discountDebitNoteAmount?: number;
  beforeTds: number;
  tds: number;
  netAmount: number;
  paidAmount: number;
  balanceAmount: number;
  pendingAmount?: number;
  items: Record<string, any>[];
}

export interface SalesReportPartyGroup {
  partyName: string;
  count: number;
  qty: number;
  taxableAmount: number;
  gstAmount: number;
  creditNoteAmount: number;
  tdsAmount: number;
  netAmount: number;
  receivedAmount: number;
  pendingAmount: number;
  items: Record<string, any>[];
}

export interface SalesSummaryRow {
  key: string;
  monthKey: string;
  month: string;
  sku: string;
  source: string;
  unit: string;
  salesQty: number;
  salesAmount: number;
  returnQty: number;
  returnAmount: number;
  netQty: number;
  netAmount: number;
}

export interface SalesSummaryTotal {
  count: number;
  salesQty: number;
  salesAmount: number;
  returnQty: number;
  returnAmount: number;
  netQty: number;
  netAmount: number;
}

export interface SalesDetailRow {
  id: string;
  date: string;
  invoiceNo: string;
  invoiceType: string;
  partyName: string;
  source: string;
  sku: string;
  size?: string;
  particular: string;
  qty: number;
  rate: number;
  taxableAmount: number;
  gstAmount: number;
  netAmount: number;
}

export interface SalesDetailTotal {
  count: number;
  qty: number;
  taxableAmount: number;
  gstAmount: number;
  netAmount: number;
}

export interface PurchaseSummaryRow {
  key: string;
  monthKey: string;
  month: string;
  sku: string;
  source: string;
  unit: string;
  purchaseQty: number;
  purchaseAmount: number;
  returnQty: number;
  returnAmount: number;
  netQty: number;
  netAmount: number;
}

export interface PurchaseSummaryTotal {
  count: number;
  purchaseQty: number;
  purchaseAmount: number;
  returnQty: number;
  returnAmount: number;
  netQty: number;
  netAmount: number;
}

export interface ProfitLossResponse extends Omit<ReportResponse, "accounts"> {
  parties?: any[];
  grandTotal?: Record<string, number>;
  summaryRows?: SalesSummaryRow[];
  summaryTotal?: SalesSummaryTotal;
  purchaseSummaryRows?: PurchaseSummaryRow[];
  purchaseSummaryTotal?: PurchaseSummaryTotal;
  partyOptions?: string[];
  detailRows?: SalesDetailRow[];
  detailTotal?: SalesDetailTotal;
  detailFilterOptions?: {
    parties: string[];
    materialSkus: string[];
    productSkus: string[];
    invoiceTypes: string[];
  };
  filterOptions?: {
    categories: string[];
    masterSkus: string[];
    productSkus: string[];
  };
  summary?: {
    totalUnits: number;
    totalSalesAmount: number;
    totalCostAmount: number;
    totalPlAmount: number;
    totalPlPercent: number;
    totalPlPerPcs: number;
  };
}
export interface ReportResponse {
  accounts: ReportAccountOption[];
  kpis: Record<string, string | number>;
  analytics?: AmazonReportAnalytics;
  rows: Record<string, any>[];
  total: number;
  page: number;
  limit: number;
}

export interface ReportQueryParams {
  tab: string;
  search?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  accountId?: string;
  page?: number;
  limit?: number;
}

export interface RemunerationSalaryEntry {
  date: string;
  lotNo: string;
  sku: string;
  department: string;
  processName: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface RemunerationSalaryItem {
  id: string;
  employeeId: string;
  fullName: string;
  department: string;
  designation: string;
  workerProcess?: string;
  salaryType: string;
  type: "remuneration" | "salaried";
  earning: number;
  deduction: number;
  netSalary: number;
  advancePayment: number;
  netPayable: number;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  accountHolderName?: string;
  salariedBreakdown?: {
    regularHours: number;
    hourlyRate: number;
    regularPay: number;
    otHours: number;
    otRate: number;
    otPay: number;
    absentHours: number;
  };
  entries?: RemunerationSalaryEntry[];
}

export interface RemunerationSalarySummary {
  startDate: string;
  endDate: string;
  periodLabel: string;
  partiesCount: number;
  remunerationEarning: number;
  salariedEarning: number;
  remunerationDeduction: number;
  salariedDeduction: number;
  remunerationNetSalary: number;
  salariedNetSalary: number;
  remunerationAdvance: number;
  salariedAdvance: number;
  remunerationNetPayable: number;
  salariedNetPayable: number;
}

export interface RemunerationSalaryRun extends RemunerationSalarySummary {
  id: string;
  status: "Pending" | "Confirmed";
  items?: RemunerationSalaryItem[];
  createdAt?: string;
}

export interface RemunerationGenerateResponse {
  summary: RemunerationSalarySummary;
  items: RemunerationSalaryItem[];
}

export interface CustomReportColumn {
  key: string;
  label: string;
  align?: "left" | "right";
  currency?: boolean;
  date?: boolean;
}

export interface LedgerOption {
  value: string;
  label: string;
  code: string;
  ledgerType: string;
  openingBalance: number;
  balanceType: string;
}

export interface LedgerAccountInfo {
  accountName: string;
  accountCode: string;
  ledgerType: string;
  openingBalanceText: string;
}

export interface CustomReportResponse {
  reportKey: string;
  ledgerOptions?: LedgerOption[];
  partyOptions?: string[];
  accountInfo?: LedgerAccountInfo | null;
  columns: CustomReportColumn[];
  rows: Record<string, any>[];
  totalRow: Record<string, any> | null;
}

export interface PlaAnalysisRow {
  monthKey: string;
  monthYear: string;
  advertisement: number;
  unitsSold: number;
  costPerUnit: number;
}

export interface PlaAnalysisWebstoreOption {
  id: string;
  marketplaceName: string;
  storeName: string;
}

export interface PlaAnalysisResponse {
  filterOptions: {
    marketplaces: string[];
    webstores: PlaAnalysisWebstoreOption[];
  };
  rows: PlaAnalysisRow[];
  allRows: PlaAnalysisRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: {
    totalAdvertisement: number;
    totalUnitsSold: number;
    avgCostPerUnit: number;
  };
}

export const reportService = {
  async getReport(
    marketplace: ReportMarketplace,
    params: ReportQueryParams
  ): Promise<ReportResponse> {
    const qs = new URLSearchParams();
    qs.set("tab", params.tab);
    if (params.search) qs.set("search", params.search);
    if (params.status) qs.set("status", params.status);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.accountId) qs.set("accountId", params.accountId);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/${marketplace}?${qs.toString()}`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || `Failed to load ${marketplace} report`);
    }
    return json.data;
  },

  async getPlaAnalysisReport(params: {
    marketplace?: string;
    webstore?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }): Promise<PlaAnalysisResponse> {
    const qs = new URLSearchParams();
    if (params.marketplace) qs.set("marketplace", params.marketplace);
    if (params.webstore) qs.set("webstore", params.webstore);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/promotion/pla-analysis?${qs.toString()}`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to load PLA Analysis report");
    }
    return json.data;
  },

  async getAccountReport(
    type: AccountReportType,
    params: Omit<ReportQueryParams, "tab"> & {
      reportKey?: string;
      category?: string;
      masterSku?: string;
      productSku?: string;
      missingCost?: string;
      includeAllCompany?: boolean;
      party?: string;
      sku?: string;
      groupBy?: string;
      materialSku?: string;
      invoiceType?: string;
    }
  ): Promise<ProfitLossResponse> {
    const qs = new URLSearchParams();
    if (params.reportKey) qs.set("reportKey", params.reportKey);
    if (params.category) qs.set("category", params.category);
    if (params.masterSku) qs.set("masterSku", params.masterSku);
    if (params.productSku) qs.set("productSku", params.productSku);
    if (params.missingCost) qs.set("missingCost", params.missingCost);
    if (params.includeAllCompany !== undefined) {
      qs.set("includeAllCompany", String(params.includeAllCompany));
    }
    if (params.party) qs.set("party", params.party);
    if (params.sku) qs.set("sku", params.sku);
    if (params.groupBy) qs.set("groupBy", params.groupBy);
    if (params.materialSku) qs.set("materialSku", params.materialSku);
    if (params.invoiceType) qs.set("invoiceType", params.invoiceType);
    if (params.search) qs.set("search", params.search);
    if (params.status) qs.set("status", params.status);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/account/${type}?${qs.toString()}`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || `Failed to load ${type} report`);
    }
    return json.data;
  },

  async getRemunerationSalaryRuns(params: {
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{ rows: RemunerationSalaryRun[]; total: number; page: number; limit: number }> {
    const qs = new URLSearchParams({ mode: "runs" });
    if (params.search) qs.set("search", params.search);
    if (params.status) qs.set("status", params.status);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/account/remuneration-salary?${qs.toString()}`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to load remuneration & salary reports");
    }
    return json.data;
  },

  async getRemunerationSalaryById(id: string): Promise<RemunerationSalaryRun> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/account/remuneration-salary/${id}`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to load salary report details");
    }
    return json.data;
  },

  async generateRemunerationSalary(params: {
    startDate: string;
    endDate: string;
  }): Promise<RemunerationGenerateResponse> {
    const qs = new URLSearchParams({
      mode: "generate",
      startDate: params.startDate,
      endDate: params.endDate,
    });
    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/account/remuneration-salary?${qs.toString()}`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to generate remuneration & salary report");
    }
    return json.data;
  },

  async saveRemunerationSalary(
    payload: RemunerationSalarySummary & { items: RemunerationSalaryItem[] }
  ): Promise<RemunerationSalaryRun> {
    const res = await fetchWithAuth(`${API_BASE_URL}/reports/account/remuneration-salary`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to save remuneration & salary report");
    }
    return json.data;
  },

  async updateRemunerationSalaryStatus(
    id: string,
    status: "Pending" | "Confirmed"
  ): Promise<RemunerationSalaryRun> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/account/remuneration-salary/${id}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to update status");
    }
    return json.data;
  },

  async deleteRemunerationSalary(id: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/reports/account/remuneration-salary/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to delete report");
    }
  },

  async getSalesStockForecastingReport(params: {
    startDate?: string;
    endDate?: string;
    category?: string;
    masterSku?: string;
    productSku?: string;
    includeAllCompany?: boolean;
  }): Promise<SalesStockForecastingResponse> {
    const qs = new URLSearchParams();
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.category && params.category !== "All") qs.set("category", params.category);
    if (params.masterSku && params.masterSku !== "All") qs.set("masterSku", params.masterSku);
    if (params.productSku && params.productSku !== "All") qs.set("productSku", params.productSku);
    qs.set("includeAllCompany", params.includeAllCompany ? "true" : "false");

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/sales/stock-forecasting?${qs.toString()}`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to load Sales & Stock Forecasting Report");
    }
    return json.data;
  },

  async getProductRateReport(params: {
    masterSku?: string;
    search?: string;
    category?: string;
  }): Promise<ProductRateReportResponse> {
    const qs = new URLSearchParams();
    if (params.masterSku && params.masterSku !== "All") qs.set("masterSku", params.masterSku);
    if (params.search) qs.set("search", params.search);
    if (params.category && params.category !== "All") qs.set("category", params.category);

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/sales/product-sales-rate?${qs.toString()}`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to load Product Rate Report");
    }
    return json.data;
  },

  async setProductSalesRates(payload: {
    productId: string;
    dealerRate: number;
    retailRate: number;
  }): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/products/revise-prices`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [
          {
            productId: payload.productId,
            dealerRate: payload.dealerRate,
            retailRate: payload.retailRate,
          },
        ],
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to update sales rates");
    }
  },

  async getCustomReport(params: {
    reportKey: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    asOnDate?: string;
    party?: string;
    voucherType?: string;
    ledgerKey?: string;
    taxInvoice?: boolean;
    retailInvoice?: boolean;
    allCompanies?: boolean;
    inHouse?: boolean;
    jobWork?: boolean;
    purchase?: boolean;
  }): Promise<CustomReportResponse> {
    const qs = new URLSearchParams();
    if (params.reportKey) qs.set("reportKey", params.reportKey);
    if (params.search) qs.set("search", params.search);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.asOnDate) qs.set("asOnDate", params.asOnDate);
    if (params.party) qs.set("party", params.party);
    if (params.voucherType) qs.set("voucherType", params.voucherType);
    if (params.ledgerKey) qs.set("ledgerKey", params.ledgerKey);
    if (params.taxInvoice !== undefined) qs.set("taxInvoice", String(params.taxInvoice));
    if (params.retailInvoice !== undefined) qs.set("retailInvoice", String(params.retailInvoice));
    if (params.allCompanies !== undefined) qs.set("allCompanies", String(params.allCompanies));
    if (params.inHouse !== undefined) qs.set("inHouse", String(params.inHouse));
    if (params.jobWork !== undefined) qs.set("jobWork", String(params.jobWork));
    if (params.purchase !== undefined) qs.set("purchase", String(params.purchase));

    const res = await fetchWithAuth(`${API_BASE_URL}/reports/custom?${qs.toString()}`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to load custom report");
    }
    return json.data;
  },
};

export interface ForecastingHorizonMap {
  15: number;
  30: number;
  45: number;
  60: number;
  90: number;
  120: number;
}

export interface ForecastingSizeRow {
  id: string;
  variantSku: string;
  size: string;
  sale: number;
  avgPerDay: number;
  stock: number;
  inProd: number;
  stockDays: number;
  requiredIn: ForecastingHorizonMap;
}

export interface ForecastingProductRow {
  id: string;
  productSku: string;
  masterSku: string;
  productName: string;
  category: string;
  totalSale: number;
  avgSalePerDay: number;
  stock: number;
  inProd: number;
  stockDays: number;
  prodDay: number;
  requiredIn: ForecastingHorizonMap;
  sizesCount: number;
  sizes: ForecastingSizeRow[];
}

export interface SalesStockForecastingResponse {
  meta: {
    startDate: string;
    endDate: string;
    days: number;
    includeAllCompany: boolean;
    totalRows: number;
  };
  filterOptions: {
    categories: string[];
    masterSkus: string[];
    productSkus: string[];
  };
  rows: ForecastingProductRow[];
}

export interface SizeRatePair {
  dealerRate: number;
  retailRate: number;
}

export interface ProductRateChildRow {
  id: string;
  productSku: string;
  rateBySize: Record<string, SizeRatePair>;
}

export interface ProductRateMasterRow {
  id: string;
  masterSku: string;
  productName: string;
  category: string;
  sizes: string[];
  avgDealerRate: number;
  avgRetailRate: number;
  rateBySize: Record<string, SizeRatePair>;
  children: ProductRateChildRow[];
}

export interface ProductRateReportResponse {
  filterOptions: {
    masterSkus: string[];
    categories: string[];
  };
  allSizes: string[];
  rows: ProductRateMasterRow[];
}
