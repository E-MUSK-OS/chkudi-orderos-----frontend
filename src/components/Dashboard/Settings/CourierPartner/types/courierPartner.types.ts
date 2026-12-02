export interface CourierPartner {
  id: string;
  userId: string;
  code: number;
  name: string;
  logo?: string | null;
  dor: string;
  freeTrackingNo: number;
  servicePriority: number;
  isTrackingNoRequired: boolean;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CourierPartnerListResponse {
  items: CourierPartner[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CourierPartnerPayload {
  code?: number;
  name: string;
  logo?: string | null;
  dor?: string;
  servicePriority?: number;
  isTrackingNoRequired?: boolean;
}

export interface CourierTrackingNumberItem {
  id: string;
  courierPartnerId: string;
  trackingNo: string;
  isUsed: boolean;
  usedAt?: string | null;
  createdAt: string;
}

export interface CourierTrackingListResponse {
  items: CourierTrackingNumberItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
