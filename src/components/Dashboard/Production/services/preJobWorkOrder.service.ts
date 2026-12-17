import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface PreJobWorkOrderItem {
  id: string;
  designMaterial: string;
  color: string;
  lotNo: string;
  realStock: number;
  availableStock: number;
  requiredQty: number;
  lessPercent: number;
  orderQty: number;
  unit: string;
}

export interface PreJobWorkConsumptionRow {
  id: string;
  designMaterial: string;
  materialName: string;
  color: string;
  consumptionRate: number;
  consumptionUnit: string;
  width: string;
  gsm: string;
}

export interface PreJobWorkEstimateRow {
  id: string;
  materialName: string;
  requiredQty: number;
  partyAvailableStock: number;
  realStock: number;
  availableStock: number;
}

export interface PreJobWorkOrderRecord {
  id: string;
  userId?: string;
  orderNo: string;
  orderDate: string;
  expRequiredDate: string;
  processName: string;
  partyId: string;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  preparedBy: string;
  remarks: string;
  status: string;
  totalRequiredQty: number;
  totalOrderQty: number;
  totalReturnQty: number;
  totalShortQty: number;
  items: PreJobWorkOrderItem[];
  consumptions: PreJobWorkConsumptionRow[];
  estimates: PreJobWorkEstimateRow[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PreJobWorkMaterialOption {
  id: string;
  materialId?: string;
  variantId?: string;
  name: string;
  sku: string;
  color: string;
  unit: string;
  lotNo: string;
  realStock: number;
  availableStock: number;
  width: string;
  gsm: string;
  consumptions?: Array<{
    materialName: string;
    color: string;
    consumptionRate: number;
    consumptionUnit: string;
    width: string;
    gsm: string;
    realStock: number;
    availableStock: number;
  }>;
}

export interface PreJobWorkPartyOption {
  id: string;
  partyName: string;
  phone?: string;
  gstin?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
}

export interface PreJobWorkOrdersPayload {
  orders: PreJobWorkOrderRecord[];
  nextOrderNo: string;
  materials: PreJobWorkMaterialOption[];
  parties: PreJobWorkPartyOption[];
  preparedBy: string;
}

async function parseJson<T>(res: Response, fallbackMsg: string): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || fallbackMsg);
  }
  return (json?.data ?? json) as T;
}

export const preJobWorkOrderService = {
  async getAll(): Promise<PreJobWorkOrdersPayload> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-job-work-orders`, {
      method: "GET",
    });
    return parseJson<PreJobWorkOrdersPayload>(
      res,
      "Failed to load Pre Job Work Orders"
    );
  },

  async create(
    payload: Partial<PreJobWorkOrderRecord>
  ): Promise<PreJobWorkOrderRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-job-work-orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PreJobWorkOrderRecord>(
      res,
      "Failed to create Pre Job Work Order"
    );
  },

  async update(
    id: string,
    payload: Partial<PreJobWorkOrderRecord>
  ): Promise<PreJobWorkOrderRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-job-work-orders/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PreJobWorkOrderRecord>(
      res,
      "Failed to update Pre Job Work Order"
    );
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-job-work-orders/${id}`, {
      method: "DELETE",
    });
    await parseJson(res, "Failed to delete Pre Job Work Order");
  },
};
