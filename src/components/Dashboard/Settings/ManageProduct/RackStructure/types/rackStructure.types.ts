export interface RackStructure {
  id: string;
  userId: string;
  code: number;
  rackAddress: string;
  capacity: number;
  storedUnits: number;
  freeSpace: number;
  createdAt: string;
  updatedAt: string;
}

export interface RackStructureSummary {
  totalRacks: number;
  totalCapacity: number;
  totalStoredUnits: number;
  totalFreeSpace: number;
}

export interface RackStructureListResponse {
  items: RackStructure[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: RackStructureSummary;
}

export interface RackStructurePayload {
  rackAddress: string;
  capacity: number;
}

export interface RackImportResponse {
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  totalProcessed: number;
}
