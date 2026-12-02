export interface ProductTaxClass {
  id: string;
  userId: string;
  code: number;
  name: string;
  vat: number;
  cst: number;
  cstFormC: number;
  additionalTax: number;
  gst: number;
  state: string;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductTaxClassListResponse {
  items: ProductTaxClass[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductTaxClassPayload {
  code?: number;
  name: string;
  vat: number;
  cst: number;
  cstFormC: number;
  additionalTax: number;
  gst: number;
  state: string;
}

export interface ServiceTds {
  id: string;
  userId: string;
  code: number;
  nameOfService: string;
  tdsRate: number;
  tdsSection?: string | null;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceTdsListResponse {
  items: ServiceTds[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ServiceTdsPayload {
  code?: number;
  nameOfService: string;
  tdsRate: number;
  tdsSection?: string | null;
}
