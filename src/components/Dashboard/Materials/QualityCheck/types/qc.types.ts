export interface QcPendingItem {
  id: string;
  takaNo: string;
  barcode?: string;
  materialId?: string | null;
  sku: string;
  color?: string;
  category: string;
  unit: string;
  qty: number;
  rate: number;
  width: number;
  gsm: number;
  source: string;
  sourceId?: string;
  partyName: string;
  refNo: string;
  refDate?: string;
  isIssued: boolean;
}

export interface QcSplitDetail {
  takaNo: string;
  passedQty: number;
  width: number;
  gsm: number;
  finalRate: number;
}

export interface QualityCheckRecord {
  id: string;
  qcNo: string;
  qcDate: string;
  status: string;
  source: string;
  sourceId?: string | null;
  takaNo: string;
  barcode?: string | null;
  materialId?: string | null;
  sku: string;
  color?: string | null;
  category?: string | null;
  unit?: string | null;
  partyName?: string | null;
  refNo?: string | null;
  refDate?: string | null;
  qcType: "Reduce" | "Split" | "Reject" | string;
  originalQty: number;
  originalRate: number;
  passedQty: number;
  failedQty: number;
  shortQty: number;
  rejectQty: number;
  finalRate: number;
  width: number;
  gsm: number;
  splitDetails?: QcSplitDetail[];
  preparedBy?: string | null;
  checkedBy?: string | null;
  remarks?: string | null;
  isIssued: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface QcFiltersState {
  category: string;
  takaNo: string;
  refNo: string;
  isIssued: string;
  qcType?: string;
  startDate: string;
  endDate: string;
  search: string;
  page: number;
  limit: number;
}

export interface QcStaffUser {
  id: string;
  fullName: string;
  username: string;
  role: string;
  department?: string | null;
  departments?: string[];
}
