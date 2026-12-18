import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface OutSideJobWorkReportReturnDetail {
  no: string;
  partyChallanNo: string;
  date: string;
  qty: number;
  shortQty: number;
  rate: number;
  amount: number;
  unit: string;
  source: string;
}

export interface OutSideJobWorkReportRow {
  id: string;
  orderNo: string;
  orderDate: string;
  partyName: string;
  lotNo: string;
  productSku: string;
  orderQty: number;
  unit: string;
  returnNo: string;
  partyChallanNo: string;
  returnDate: string;
  returnQty: number;
  pendingQty: number;
  status: string;
  returnDetails: OutSideJobWorkReportReturnDetail[];
}

export const outSideJobWorkReportService = {
  async getAll(): Promise<{ rows: OutSideJobWorkReportRow[] }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-report`,
      { method: "GET" }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      throw new Error(json?.message || "Failed to load Job Work Report");
    }
    return (json?.data ?? json) as { rows: OutSideJobWorkReportRow[] };
  },
};
