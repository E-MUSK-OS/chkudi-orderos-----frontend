import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface MPRLinkedReturnSummary {
  mprNo: string;
  returnDate?: string | null;
  retQty: number;
  conQty: number;
  returnWeight?: number;
  shortPercent?: number;
  rate?: number;
}

export interface MillProcessReportRow {
  id: string;
  orderNo: string;
  stnNo: string;
  partyName: string;
  designSku: string;
  orderQty: number;
  unit: string;
  processName: string;
  materialSku: string;
  consumedQty: number;
  returnQty: number;
  returnWeight: number;
  shortPercent: number;
  orderDate: string;
  expRequiredDate?: string | null;
  pendingQty: number;
  linkedReturns: MPRLinkedReturnSummary[];
}

export const millProcessReportService = {
  getAll: async (): Promise<{ rows: MillProcessReportRow[] }> => {
    const res = await fetchWithAuth(`${API_BASE_URL}/mill-process-reports/`);
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Mill Process Report request failed.");
    }
    return json.data as { rows: MillProcessReportRow[] };
  },
};
