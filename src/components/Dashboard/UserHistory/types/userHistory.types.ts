export interface UserHistoryUserSummary {
  id: string;
  fullName: string;
  username: string;
  email: string | null;
  role: "SUPERADMIN" | "ADMIN" | "USER" | string;
  department: string | null;
  avatar: string | null;
  isActive: boolean;
  activityCount: number;
  lastActivityAt: string | null;
}

export interface UserActivityLogItem {
  id: string;
  workspaceId: string;
  userId: string;
  userName: string;
  userEmail: string | null;
  userRole: string;
  action: string;
  module: string;
  entityId: string | null;
  entityNo: string | null;
  method: string | null;
  path: string | null;
  description: string;
  details: Record<string, any> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface UserHistorySummaryCounts {
  total: number;
  CREATE: number;
  VIEW: number;
  UPDATE: number;
  DELETE: number;
  LOGIN: number;
  OTHER: number;
}

export interface UserHistoryResponse {
  logs: UserActivityLogItem[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  summary: UserHistorySummaryCounts;
  modules: string[];
}

export interface DateFilterValue {
  mode: "range" | "multiple";
  startDate: string;
  endDate: string;
  dates: string[];
}
