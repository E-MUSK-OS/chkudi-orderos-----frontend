import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface PreJobWorkReportOrderDetail {
  no: string;
  date: string;
  expReqDate: string;
  processName: string;
  orderQty: number;
  unit: string;
}

export interface PreJobWorkReportReturnDetail {
  no: string;
  date: string;
  consumedQty: number;
  returnQty: number;
  returnWeight: number;
  shortPercent: number;
  rate: number;
  unit: string;
}

export interface PreJobWorkReportRow {
  id: string;
  partyName: string;
  designSku: string;
  processName: string;
  materialSku: string;
  unit: string;
  orderQty: number;
  consumedQty: number;
  returnQty: number;
  returnWeight: number;
  shortQty: number;
  shortPercent: number;
  date: string;
  expRequiredDate: string;
  pendingQty: number;
  orderDetails: PreJobWorkReportOrderDetail[];
  returnDetails: PreJobWorkReportReturnDetail[];
}

export const preJobWorkReportService = {
  async getAll(): Promise<{ rows: PreJobWorkReportRow[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-job-work-report`, {
      method: "GET",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      throw new Error(json?.message || "Failed to load Pre Job Work Report");
    }
    return (json?.data ?? json) as { rows: PreJobWorkReportRow[] };
  },
};
