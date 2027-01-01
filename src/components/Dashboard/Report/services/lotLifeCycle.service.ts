import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface LotLifeCycleOption {
  lotNo: string;
  productSku: string;
}

export interface LotLifeCycleDetailRow {
  size: string;
  bundle: string;
  employee: string;
  issued: number;
  returned: number;
  short: number;
  pending: number;
}

export interface LotLifeCycleMasterRow {
  masterName: string;
  processName: string;
  worksite: string;
  issued: number;
  returned: number;
  short: number;
  pending: number;
  issuedDate: string;
  returnDate: string;
  expectedDate?: string;
  detailRows?: LotLifeCycleDetailRow[];
}

export interface LotLifeCycleStageSummary {
  key: string;
  number: number;
  title: string;
  subtitle: string;
  hasProcessCol?: boolean;
  ordered: number;
  received: number;
  short: number;
  pending: number;
  masterRows: LotLifeCycleMasterRow[];
}

export interface LotLifeCycleResponse {
  summary: {
    lotNo: string;
    productSku: string;
    imageUrl: string;
    refParty: string;
    color: string;
    worksiteType: string;
    status: string;
    targetQty: number;
    cutQty: number;
    shortQty: number;
    pendingQty: number;
    stockInQty: number;
    creationDate: string;
    expDate: string;
  };
  stepper: {
    orderQty: number;
    layerBatchCount: number;
    layerQty: number;
    bundlingQty: number;
    preStitching: LotLifeCycleStageSummary;
    stitching: LotLifeCycleStageSummary;
    preFinishing: LotLifeCycleStageSummary;
    finishing: LotLifeCycleStageSummary;
    stockInQty: number;
  };
  cutting: {
    ordered: number;
    received: number;
    short: number;
    pending: number;
    lastReturnDate: string;
    sizes: string[];
    orderSummaryRows: {
      masterName: string;
      orderDate: string;
      expectedDate: string;
      sizeQtyMap: Record<string, number>;
      ordered: number;
    }[];
    layeringRows: {
      batchNo: string | number;
      fabricSku: string;
      takaNo: string;
      noOfLayers: number;
      totalPcs: number;
      usedQty: number;
      shortQty: number;
      masterName: string;
      entryDate?: string;
      width?: string;
      length?: string;
      weight?: string;
      configSizes?: { size: string; qty: number }[];
    }[];
    bundlingRows: {
      bundleNo: string;
      size: string;
      qty: number;
      shortQty: number;
    }[];
  };
  stages: LotLifeCycleStageSummary[];
}

export const lotLifeCycleService = {
  async getOptions(): Promise<LotLifeCycleOption[]> {
    const res = await fetchWithAuth(`${API_BASE_URL}/lot-life-cycle/options`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Failed to load lot options");
    }
    return json.data || [];
  },

  async getLotLifeCycle(lotNo: string): Promise<LotLifeCycleResponse> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/lot-life-cycle/${encodeURIComponent(lotNo)}`
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Failed to load lot life cycle");
    }
    return json.data;
  },
};
