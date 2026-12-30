import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface LotListOption {
  lotNo: string;
  productSku: string;
  targetQty: number;
}

export interface LotProcessItem {
  name: string;
  issued: number;
  completed: number;
  short: number;
  pending: number;
  stockQty?: number;
  status: string;
}

export interface LotStageGroup {
  stageKey: string;
  stageLabel: string;
  processes: LotProcessItem[];
}

export interface LotRepairingStats {
  issue: number;
  done: number;
  pending: number;
  short: number;
}

export interface ProductionLotStatusDetail {
  lotNo: string;
  productSku: string;
  imageUrl: string;
  targetQty: number;
  completedQty: number;
  shortQty: number;
  startDate: string;
  expCompletionDate: string;
  repairing: LotRepairingStats;
  stages: LotStageGroup[];
}

async function parseJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
  }
  return (json?.data ?? json) as T;
}

const BASE = `${API_BASE_URL}/production-lot-status`;

export const productionLotStatusService = {
  async getLots(): Promise<{ lots: LotListOption[] }> {
    const res = await fetchWithAuth(BASE);
    return parseJson<{ lots: LotListOption[] }>(res);
  },

  async getLotDetail(lotNo: string): Promise<ProductionLotStatusDetail> {
    const res = await fetchWithAuth(`${BASE}/${encodeURIComponent(lotNo)}`);
    return parseJson<ProductionLotStatusDetail>(res);
  },
};
