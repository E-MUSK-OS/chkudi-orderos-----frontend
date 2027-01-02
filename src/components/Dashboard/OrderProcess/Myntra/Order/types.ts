export interface MyntraOrderLineEntry {
  orderLineId?: string | number;
  id?: string | number;
  skuCode?: string;
  quantity?: number;
  qty?: number;
  sku?: string;
  status_code?: string;
  tagloopRequired?: boolean;
  tagLoopRequired?: boolean;
  isTagLoopRequired?: boolean;
  warehouse?: string;
}

export interface Order {
  id: number;
  orderId: string;
  sku: string;
  orderedOn: string;
  orderedOnIso?: string;
  onHold: boolean;
  items: number;
  quantity: number;
  processStartTime: string;
  store: string;

  status: "OPEN" | "PRIORITY" | "PICKING" | "DISPATCH" | "TRANSIT" | "CANCELLED";
  tagLoopRequired?: boolean;
  picklistId?: string | null;
  packetId?: string | null;
  trackingNumber?: string | null;
  assignedTag?: string | null;
  orderLineIds?: MyntraOrderLineEntry[];
  rawPayload?: Record<string, unknown>;
}