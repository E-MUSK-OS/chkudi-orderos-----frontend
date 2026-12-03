export interface MinLotDetail {
  lotId?: string;
  lotNo: string;
  productSku?: string;
  masterSku?: string;
  quantity?: number;
}

export interface MinTakaEntry {
  takaId: string;
  takaNo: string;
  qty: number;
  width?: string;
  gsm?: string;
  barcode?: string;
  source?: "inventory" | "basket";
  challanNo?: string;
}

export interface MinAssessmentDetail {
  availableStock: number;
  partyRealStock: number;
  surplusShort: number;
  remark: string;
}

export interface MaterialIssueNoteItem {
  id?: string;
  itemNo: number;
  materialId?: string | null;
  sku: string;
  materialName: string;
  unit: string;
  realStock: number;
  availableStock: number;
  partyAvailableStock: number;
  orderQty: number;
  issueQty: number;
  rate: number;
  width?: string;
  gsm?: string;
  isAlter?: boolean;
  amount: number;
  takaDetails: MinTakaEntry[];
  assessment?: MinAssessmentDetail;
}

export interface MaterialIssueNote {
  id: string;
  minNo: string;
  issueDate: string;
  department?: string | null;
  lotDetails?: MinLotDetail[];
  refNo?: string | null;
  refMaster?: string | null;
  mioNo?: string | null;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGst?: string | null;
  preparedBy?: string | null;
  issuedBy?: string | null;
  checkedBy?: string | null;
  totalIssueQty: number;
  totalAmount: number;
  remarks?: string | null;
  items: MaterialIssueNoteItem[];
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

export interface MinStaffUser {
  id: string;
  fullName: string;
  username: string;
  role: string;
  department?: string | null;
  departments?: string[];
}

export interface MinMetaData {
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
  staffUsers: MinStaffUser[];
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

export interface MinFiltersState {
  materialSku: string;
  productSku: string;
  lotNo: string;
  party: string;
  department: string;
  startDate: string;
  endDate: string;
  search: string;
  page: number;
  limit: number;
}
