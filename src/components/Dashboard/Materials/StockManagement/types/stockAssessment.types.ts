export interface StockAssessmentRecord {
  id: string;
  assessmentDate: string;
  partyId?: string | null;
  partyName: string;
  materialId?: string | null;
  variantId?: string | null;
  sku: string;
  unit?: string | null;
  department?: string | null;
  refNo?: string | null;
  availableStock: number;
  realStock: number;
  status: "Pending" | "Accepted" | "Rejected" | string;
  remarks?: string | null;
  createdAt?: string;
}

export interface StockAssessmentParty {
  id: string;
  partyName: string;
  phone?: string | null;
  whatsapp?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  gstin?: string | null;
}

export interface StockAssessmentMaterialCandidate {
  variantId: string;
  materialId: string;
  sku: string;
  unit: string;
  referenceParty?: string;
  availableStock: number;
  realStock: number;
  remarks?: string;
}

export interface StockAssessmentFiltersState {
  search: string;
  status: string;
  startDate: string;
  endDate: string;
  page: number;
  limit: number;
}
