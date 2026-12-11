export interface Webstore {
  id: string;
  userId: string;

  // 1. Basic Information
  code: number;
  marketplaceName: string;
  marketplaceLogo?: string | null;
  marketplaceAvtar?: string | null;
  storeName: string;
  parentOrChild: "Parent" | "Child" | string;
  parentWebstoreId?: string | null;
  parentWebstore?: {
    id: string;
    storeName: string;
    marketplaceName: string;
    parentOrChild: string;
  } | null;
  registeredEmail?: string | null;
  contactUsEmail?: string | null;
  registeredPhone?: string | null;
  contactUsPhone?: string | null;
  registrationDate: string;
  skuCount: number;

  // 2. Address / Billing Details
  billTo?: string | null;
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  pincode?: string | null;
  state?: string | null;
  gstNo?: string | null;

  // 3. Bank Account
  bankAccount?: string | null;
  bankIfscCode?: string | null;
  lastPaymentDate?: string | null;

  // 4. Configuration Flags
  isActive: boolean;
  returnActive: boolean;
  isOnTpBased: boolean;
  isOnResellerBased: boolean;
  validateStoreBeforeUploading: boolean;
  isManifestBasedSalesInvoice: boolean;
  warehouseCode?: string | null;

  // 5. Legacy API Configuration
  sellerId?: string | null;
  secretKey?: string | null;
  marketplaceId?: string | null;
  authToken?: string | null;
  awsAccessKey?: string | null;
  endPoints?: string | null;

  // 6. Selling Partner API Configuration (SP-API)
  spapiOauthCode?: string | null;
  sellingPartnerId?: string | null;
  mwsAuthToken?: string | null;
  refreshToken?: string | null;
  accessToken?: string | null;
  spMarketplaceId?: string | null;
  spClientId?: string | null;
  spClientSecret?: string | null;
  spAwsAccessKey?: string | null;
  spAwsSecretKey?: string | null;

  createdAt: string;
  updatedAt: string;
}

export interface WebstoreFilterState {
  search: string;
  marketplaceName: string;
  isActive: "All" | "Active" | "Inactive";
  sortBy: string;
  sortOrder: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export type WebstoreViewMode = "list" | "create" | "edit";

export interface MarketPlaceAllInfo {
  id: string;
  marketplacename: string;
  displayOrder: number;
  logo?: string | null;
  logoUrl?: string | null;
  avtar?: string | null;
  avtarUrl?: string | null;
  billTo?: string | null;
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  pincode?: string | null;
  state?: string | null;
  gst?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export const MARKETPLACE_CHANNELS = [
  "AJIO",
  "AJIO-DROPSHIP",
  "Amazon",
  "Amazon-FBA",
  "ANTOKIN",
  "Arihant Enterprise",
  "ASORT",
  "Bewakoof.com",
  "Bijnis",
  "BulBul",
  "CityMall",
  "CloudTail",
  "Club Factory",
  "Craftsvilla",
  "Cubber",
  "Dhani",
  "EBay",
  "EthnicRoop",
  "Facebook",
  "Fashion And You",
  "Fasoon",
  "FirstCry",
  "Flipkart",
  "Flipkart Advantage",
  "Foop",
  "Generic",
  "GlowRoad",
  "GOFYND",
  "Gurik",
  "HomeShop18",
  "Indian Weddings",
  "Indiarush",
  "IndZola",
  "Jabong",
  "JIO-MART",
  "Kraftly",
  "Lalan Art",
  "Laxmipati",
  "Limeroad",
  "Limeroad-SOR",
  "LovzMe",
  "Mall91",
  "Meesho",
  "Meesho WS",
  "Mirraw",
  "Monika Silk Mill",
  "Myntra",
  "Myntra Jabong",
  "Naaptol",
  "Nine Colours",
  "NuShop",
  "NYKAA",
  "OH-YA",
  "OrderCook",
  "Paytm",
  "Paytm FC",
  "PeachMode",
  "Pitarawala",
  "Rediff",
  "Rheycart",
  "Saree Flame",
  "SareeO",
  "SellTM",
  "ShareKart",
  "Shop 101",
  "Shop CJ",
  "Shopclues",
  "Shopdeck",
  "Shopee",
  "Shopify",
  "Simsim",
  "SmartBiz",
  "Smytten",
  "Snapdeal",
  "Snapdeal Plus",
  "Snapmint",
  "Solv",
  "Spoyl",
  "Style Amaze",
  "TATA CLIQ",
  "Tiexa",
  "Trell",
  "Trendy Bharat",
  "TunTun",
  "Udaan",
  "VastraQueen",
  "Voehoo",
  "Voonik",
  "WeMore",
  "WhatsApp",
  "WholesaleBox",
  "Wishbook",
  "WMall",
  "Wooplr",
  "Yaari",
  "YoYo",
  "Zinnga",
  "Zipker",
] as const;
