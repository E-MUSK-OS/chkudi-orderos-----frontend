import { api } from "@/services/api";
import { AmazonComparisonResult, AmazonOrderSummary } from "../types";
import { GetDashboardAnalyticsResponse } from "@/components/Dashboard/OrderProcess/Dashboard/types";

const BASE_URL = "/amazon-orders";

export interface AmazonPrintedOrderPayload {
  invoice: string;
  orderId: string;
  awb: string;
  asin: string;
  sellerSku: string;
  customer: string;
  packingScanStatus?: "PENDING" | "SCANNED";
  wrongPack?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SavePrintedOrdersResponse {
  success: boolean;
  message: string;
  data: {
    count: number;
    orders: any[];
  };
}

export interface AmazonOrderItem {
  id: string;
  invoice: string;
  orderId: string;
  awb: string;
  asin: string;
  sellerSku: string;
  customer: string;
  packingScanStatus: "PENDING" | "SCANNED";
  wrongPack?: boolean;
  userId: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export interface GetAmazonOrdersResponse {
  success: boolean;
  data: AmazonOrderItem[];
  total: number;
  summary?: {
    total: number;
    pending: number;
    scanned: number;
  };
  page: number;
  totalPages: number;
}

export interface UpdateScanStatusResponse {
  success: boolean;
  message: string;
  data: AmazonOrderItem;
}

export interface DailyOrderSummaryData {
  date: string | null;
  channel?: "all" | "amazon" | "flipkart";
  totalOrders: number;
  todayOrders?: number;
  scannedOrders: number;
  pendingOrders: number;
  breakdown?: {
    amazon?: { totalOrders: number; scannedOrders: number; pendingOrders: number };
    flipkart?: { totalOrders: number; scannedOrders: number; pendingOrders: number };
  };
  isLive?: boolean;
  isPermanent?: boolean;
}

export interface GetDailySummaryResponse {
  success: boolean;
  data: DailyOrderSummaryData;
}

// 7-Day History Interfaces
export interface AmazonBatchHistoryItem {
  id: string;
  batchNumber: string | null;
  batchDate: string;
  totalOrders: number;
  matchedCount: number;
  mismatchCount: number;
  matchPercentage: number;
  pdfFileName: string | null;
  zplFileName: string | null;
  summary?: AmazonOrderSummary & {
    printedCount?: number;
    printedOrderIds?: string[];
    printedAwbs?: string[];
    printedIndices?: number[];
  };
  combinedPdfUrl?: string | null;
  zplPdfUrl?: string | null;
  originalPdfUrl?: string | null;
  unmatchedPdfUrl?: string | null;
  unmatchedZplPdfUrl?: string | null;
  results?: AmazonBatchDetail["results"];
  createdAt: string;
  expiresAt: string;
}

export interface GetBatchHistoryResponse {
  success: boolean;
  data: AmazonBatchHistoryItem[];
  count: number;
}

export interface AmazonBatchDetail {
  id: string;
  batchNumber: string | null;
  batchDate: string;
  totalOrders: number;
  matchedCount: number;
  mismatchCount: number;
  matchPercentage: number;
  pdfFileName: string | null;
  zplFileName: string | null;
  summary: AmazonOrderSummary;
  results: AmazonComparisonResult[];
  combinedPdfUrl: string | null;
  zplPdfUrl: string | null;
  originalPdfUrl: string | null;
  unmatchedPdfUrl?: string | null;
  unmatchedZplPdfUrl?: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface GetBatchDetailResponse {
  success: boolean;
  data: AmazonBatchDetail;
}

export const amazonOrderService = {
  /**
   * Save a processed Amazon batch to the database with 7-day retention (expires at 6 PM on 7th day)
   */
  async saveBatch(
    formData: FormData,
    token?: string
  ): Promise<{ success: boolean; data: AmazonBatchDetail; message: string }> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    return api.post<{ success: boolean; data: AmazonBatchDetail; message: string }>(
      `${BASE_URL}/batches`,
      formData,
      userToken
    );
  },

  /**
   * Chunked upload process:
   * 1. init batch -> 2. upload chunks -> 3. process -> 4. poll status
   */
  async uploadBatchChunks(
    formData: FormData,
    onProgress?: (progress: number, status: string) => void,
    token?: string,
    onBatchInit?: (batchId: string) => void
  ): Promise<{ success: boolean; data: AmazonBatchDetail; message: string }> {
    const userToken = token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    const fileFields = ["combinedPdf", "zplPdf", "originalPdf", "unmatchedPdf", "unmatchedZplPdf", "combined_match", "converted_zpl", "original_invoices", "unmatched_invoices", "unmatched_zpl"];
    const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB chunks

    try {
      onProgress?.(0, "Initializing batch...");
      const initRes = await api.post<{ success: boolean; batchId: string }>(`${BASE_URL}/batch-chunks/init`, {}, userToken);
      const batchId = initRes.batchId;
      onBatchInit?.(batchId);

      // Extract and upload files
      let filesToUpload = [];
      for (const [key, value] of formData.entries()) {
        if (value instanceof File && fileFields.includes(key)) {
          filesToUpload.push({ fieldName: key, file: value });
        }
      }

      let totalSize = filesToUpload.reduce((acc, f) => acc + f.file.size, 0);
      let uploadedBytes = 0;

      for (const { fieldName, file } of filesToUpload) {
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
        for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
          const start = chunkIndex * CHUNK_SIZE;
          const end = Math.min(start + CHUNK_SIZE, file.size);
          const chunk = file.slice(start, end);

          const chunkFormData = new FormData();
          chunkFormData.append("fileName", fieldName); // sending fieldName as fileName, backend maps it
          chunkFormData.append("chunkIndex", chunkIndex.toString());
          chunkFormData.append("totalChunks", totalChunks.toString());
          chunkFormData.append("chunk", chunk, file.name);

          let chunkSuccess = false;
          let chunkAttempts = 0;
          while (!chunkSuccess && chunkAttempts < 3) {
            try {
              chunkAttempts++;
              await api.post(`${BASE_URL}/batch-chunks/${batchId}/chunk`, chunkFormData, userToken);
              chunkSuccess = true;
            } catch (chunkErr: any) {
              if (chunkAttempts >= 3) {
                throw new Error(`Failed to upload chunk ${chunkIndex + 1} of ${file.name} after 3 attempts. Please check your connection.`);
              }
              // Wait 1s, 2s before retrying
              await new Promise(r => setTimeout(r, chunkAttempts * 1000));
            }
          }
          
          uploadedBytes += chunk.size;
          if (totalSize > 0) {
            onProgress?.(Math.round((uploadedBytes / totalSize) * 100), `Uploading files...`);
          }
        }
      }

      onProgress?.(100, "Starting background processing...");
      // Extract non-file fields to send to process
      const summary = JSON.parse(String(formData.get("summary") || "{}"));
      if (formData.has("firstFileAt")) {
        summary.processingElapsedMs = Math.round(performance.now() - Number(formData.get("firstFileAt")));
      }
      const processPayload = {
        summary: JSON.stringify(summary),
        results: formData.get("results") as string,
        batchNumber: formData.get("batchNumber") as string,
        batchDate: formData.get("batchDate") as string,
      };

      await api.post(`${BASE_URL}/batch-chunks/${batchId}/process`, processPayload, userToken);

      // Polling loop
      while (true) {
        onProgress?.(100, "Processing database records (this may take a few minutes)...");
        await new Promise((resolve) => setTimeout(resolve, 5000)); // wait 5 seconds

        const statusRes = await api.get<{ success: boolean; status: string; data?: AmazonBatchDetail; error?: string }>(
          `${BASE_URL}/batch-chunks/${batchId}/status`,
          userToken
        );

        if (statusRes.status === "completed") {
          return { success: true, data: statusRes.data!, message: "Batch processed successfully" };
        } else if (statusRes.status === "failed") {
          throw new Error(statusRes.error || "Background processing failed");
        } else if (statusRes.status === "unknown") {
          throw new Error("Job status lost on server. Processing may have failed or server restarted.");
        }
      }
    } catch (error) {
      throw error;
    }
  },

  /**
   * Attach additional files (originalPdf, zplPdf, unmatched) to an existing batch
   */
  async attachBatchFiles(
    batchId: string,
    formData: FormData,
    token?: string
  ): Promise<{ success: boolean; data: any; message: string }> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    return api.post<{ success: boolean; data: any; message: string }>(
      `${BASE_URL}/batches/${encodeURIComponent(batchId)}/files`,
      formData,
      userToken
    );
  },

  /**
   * Get 7-day history list of active processed batches
   */
  async getBatchHistory(
    days = 7,
    token?: string,
    options?: { includeResults?: boolean }
  ): Promise<GetBatchHistoryResponse> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");
    const includeResultsParam = options?.includeResults ? "&includeResults=true" : "";

    return api.get<GetBatchHistoryResponse>(
      `${BASE_URL}/batches/history?days=${days}${includeResultsParam}`,
      userToken
    );
  },

  /**
   * Get complete batch details by ID (summary, results, file URLs)
   */
  async getBatchById(
    batchId: string,
    token?: string
  ): Promise<GetBatchDetailResponse> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    return api.get<GetBatchDetailResponse>(
      `${BASE_URL}/batches/${encodeURIComponent(batchId)}`,
      userToken
    );
  },

  /**
   * Fetch a specific PDF file from a batch as a Blob
   */
  async fetchBatchFileBlob(
    batchId: string,
    fileType: "combined" | "zpl" | "original" | "unmatched-pdf" | "unmatched-zpl" | string,
    token?: string
  ): Promise<Blob> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    return api.download(
      `${BASE_URL}/batches/${encodeURIComponent(batchId)}/files/${fileType}`,
      userToken
    );
  },

  /**
   * Delete a specific Amazon batch and its printed orders
   */
  async deleteAmazonBatch(
    batchId: string,
    token?: string
  ): Promise<{ success: boolean; message: string; data: any }> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    return api.delete<{ success: boolean; message: string; data: any }>(
      `${BASE_URL}/batches/${encodeURIComponent(batchId)}`,
      userToken
    );
  },

  /**
   * Save printed Amazon orders to the database (stored with 7-day retention)
   */
  async savePrintedOrders(
    orders: AmazonPrintedOrderPayload[],
    token?: string,
    batchId?: string
  ): Promise<SavePrintedOrdersResponse> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    return api.post<SavePrintedOrdersResponse>(
      `${BASE_URL}/save-printed`,
      { orders, batchId },
      userToken
    );
  },

  /**
   * Get Amazon orders from the database
   */
  async getOrders(
    query = "",
    token?: string
  ): Promise<GetAmazonOrdersResponse> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    return api.get<GetAmazonOrdersResponse>(
      `${BASE_URL}${query}`,
      userToken
    );
  },

  /**
   * Update packingScanStatus by AWB/Tracking ID
   */
  async updateScanStatusByAwb(
    awb: string,
    status: "PENDING" | "SCANNED" = "SCANNED",
    token?: string
  ): Promise<UpdateScanStatusResponse> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    return api.patch<UpdateScanStatusResponse>(
      `${BASE_URL}/scan/${encodeURIComponent(awb)}`,
      { status },
      userToken
    );
  },

  /**
   * Get permanent daily order summary by date (preserved beyond 7-day retention)
   * Supports channel filtering: "all" (default), "amazon", "flipkart"
   */
  async getDailySummary(
    date?: string,
    channel: "all" | "amazon" | "flipkart" = "all",
    token?: string
  ): Promise<GetDailySummaryResponse> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    const params = new URLSearchParams();
    if (date) params.append("date", date);
    if (channel) params.append("channel", channel);
    const queryString = params.toString() ? `?${params.toString()}` : "";

    return api.get<GetDailySummaryResponse>(
      `${BASE_URL}/summary${queryString}`,
      userToken
    );
  },

  /**
   * Get dashboard analytics: batch-wise progress, hourly velocity, top SKUs
   */
  async getDashboardAnalytics(
    date?: string,
    channel: "all" | "amazon" | "flipkart" = "all",
    token?: string
  ): Promise<GetDashboardAnalyticsResponse> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    const params = new URLSearchParams();
    if (date) params.append("date", date);
    if (channel) params.append("channel", channel);
    const queryString = params.toString() ? `?${params.toString()}` : "";

    return api.get<GetDashboardAnalyticsResponse>(
      `${BASE_URL}/dashboard-analytics${queryString}`,
      userToken
    );
  },

  /**
   * Update wrongPack flag for an Amazon order
   */
  async updateWrongPackStatus(
    payload: {
      id?: string;
      orderId?: string;
      awb?: string;
      wrongPack: boolean;
      batchId?: string | null;
    },
    token?: string
  ): Promise<{ success: boolean; message: string; data: { id?: string | null; orderId?: string | null; awb?: string | null; wrongPack: boolean; batchId?: string | null } }> {
    const userToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "");

    return api.patch(
      `${BASE_URL}/wrong-pack`,
      payload,
      userToken
    );
  },
};
