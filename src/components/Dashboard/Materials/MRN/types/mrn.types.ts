export interface MrnLotDetail {
  lotId?: string;
  lotNo: string;
  productSku?: string;
  masterSku?: string;
  quantity?: number;
}

export interface MrnTakaEntry {
  takaId?: string;
  takaNo: string;
  qty: number;
  width?: string;
  gsm?: string;
}

export interface MrnBasketEntry {
  basketId?: string;
  basket: string;
  rackAddress: string;
  qty: number;
}

export interface MaterialReturnNoteItem {
  id?: string;
  itemNo: number;
  materialId?: string | null;
  sku: string;
  materialName: string;
  unit: string;
  issuedQty: number;
  returnQty: number;
  rate: number;
  amount: number;
  width: number;
  gsm: number;
  takaDetails: MrnTakaEntry[];
  basketDetails: MrnBasketEntry[];
  basketEnabled: boolean;
}

export interface MaterialReturnNote {
  id: string;
  mrnNo: string;
  returnDate: string;
  department?: string | null;
  lotDetails?: MrnLotDetail[];
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGst?: string | null;
  preparedBy?: string | null;
  checkedBy?: string | null;
  totalReturnQty: number;
  totalAmount: number;
  remarks?: string | null;
  items: MaterialReturnNoteItem[];
  party?: {
    id: string;
    partyName: string;
    phone?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    gstin?: string | null;
  } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface MrnStaffUser {
  id: string;
  fullName: string;
  username: string;
  role: string;
  department?: string | null;
  departments?: string[];
}

export interface MrnMetaData {
  departments: string[];
  baskets: string[];
  lots: {
    id: string;
    lotNo: string;
    masterSku: string;
    productSku: string;
    quantity: number;
    status: string;
  }[];
  staffUsers: MrnStaffUser[];
  variantMaterials?: {
    id: string;
    materialName: string;
    masterSku: string;
    sku: string;
    category: string;
    unit: string;
    hsnCode: string;
    gstRate: number;
    materialCost: number;
    dealerRate: number;
    retailRate: number;
    salesRate: number;
  }[];
}

export interface MrnFiltersState {
  party: string;
  department: string;
  startDate: string;
  endDate: string;
  search: string;
  page: number;
  limit: number;
}
