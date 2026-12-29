import { api } from "@/services/api";

export interface MasterAdminKpis {
  totalSuperAdmins: number;
  activeSuperAdmins: number;
  lockedSuperAdmins: number;
  inactiveSuperAdmins: number;
  pendingApprovals?: number;
  totalTeamUsers: number;
  totalOperators: number;
  activeSessions: number;
  totalProducts: number;
  totalVariants: number;
  totalMaterials: number;
  totalWarehouses: number;
  totalOrders: number;
  totalSalesInvoices: number;
  totalPurchaseInvoices: number;
  totalVmsScans: number;
}

export interface PlatformOverviewResponse {
  kpis: MasterAdminKpis;
  recentSuperAdmins: Array<{
    id: string;
    fullName: string;
    email: string;
    company?: string | null;
    planName?: string | null;
    isActive: boolean;
    isLocked: boolean;
    createdAt: string;
  }>;
  planBreakdown: Array<{ planName: string; count: number }>;
}

export interface SuperAdminRow {
  id: string;
  fullName: string;
  email: string;
  username: string;
  phone?: string | null;
  company?: string | null;
  role: string;
  isActive: boolean;
  isVerified: boolean;
  isLocked: boolean;
  lockedAt?: string | null;
  allowedPages: string[];
  planName: string;
  planExpiresAt?: string | null;
  maxUsers?: number | null;
  maxWarehouses?: number | null;
  createdAt: string;
  updatedAt: string;
  stats: {
    teamCount: number;
    productCount: number;
    orderCount: number;
    invoiceCount: number;
    warehouseCount: number;
    activeSessions: number;
    lastActiveAt?: string | null;
  };
}

export interface SuperAdminListResponse {
  items: SuperAdminRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const masterAdminService = {
  async getOverview() {
    const res = await api.get<{ success: boolean; data: PlatformOverviewResponse }>(
      "/master-admin/overview"
    );
    return res.data;
  },

  async listSuperAdmins(params: {
    search?: string;
    status?: string;
    plan?: string;
    page?: number;
    limit?: number;
  } = {}) {
    const qs = new URLSearchParams();
    if (params.search?.trim()) qs.set("search", params.search.trim());
    if (params.status) qs.set("status", params.status);
    if (params.plan) qs.set("plan", params.plan);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    const query = qs.toString();
    const res = await api.get<{ success: boolean; data: SuperAdminListResponse }>(
      `/master-admin/superadmins${query ? `?${query}` : ""}`
    );
    return res.data;
  },

  async createSuperAdmin(payload: {
    fullName: string;
    email: string;
    username?: string;
    password: string;
    phone?: string;
    company?: string;
    planName?: string;
    planExpiresAt?: string | null;
    maxUsers?: number | null;
    maxWarehouses?: number | null;
    allowedPages?: string[];
  }) {
    return api.post<{ success: boolean; message: string; data: SuperAdminRow }>(
      "/master-admin/superadmins",
      payload
    );
  },

  async getSuperAdminDetails(id: string) {
    const res = await api.get<{ success: boolean; data: any }>(
      `/master-admin/superadmins/${encodeURIComponent(id)}`
    );
    return res.data;
  },

  async updateStatus(
    id: string,
    payload: { isActive?: boolean; isLocked?: boolean }
  ) {
    return api.patch<{ success: boolean; message: string; data: SuperAdminRow }>(
      `/master-admin/superadmins/${encodeURIComponent(id)}/status`,
      payload
    );
  },

  async updatePlan(
    id: string,
    payload: {
      planName?: string;
      planExpiresAt?: string | null;
      maxUsers?: number | null;
      maxWarehouses?: number | null;
      allowedPages?: string[];
    }
  ) {
    return api.patch<{ success: boolean; message: string; data: SuperAdminRow }>(
      `/master-admin/superadmins/${encodeURIComponent(id)}/plan`,
      payload
    );
  },

  async resetPassword(id: string, newPassword: string) {
    return api.post<{ success: boolean; message: string }>(
      `/master-admin/superadmins/${encodeURIComponent(id)}/reset-password`,
      { newPassword }
    );
  },

  async forceLogout(id: string) {
    return api.post<{ success: boolean; message: string }>(
      `/master-admin/superadmins/${encodeURIComponent(id)}/force-logout`,
      {}
    );
  },

  async impersonate(id: string) {
    const res = await api.post<{
      success: boolean;
      message: string;
      data: { accessToken: string; user: any };
    }>(`/master-admin/superadmins/${encodeURIComponent(id)}/impersonate`, {});
    return res.data;
  },

  async exitImpersonation() {
    const res = await api.post<{
      success: boolean;
      message: string;
      data: { user: any };
    }>("/master-admin/exit-impersonation", {});
    return res.data;
  },

  async getSupportStatus() {
    const res = await api.get<{
      success: boolean;
      data: { active: boolean; supportName?: string; startedAt?: string };
    }>("/master-admin/support-status");
    return res.data;
  },

  async sendAnnouncement(payload: {
    title: string;
    message: string;
    priority?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    targetSuperAdminIds?: string[];
  }) {
    return api.post<{
      success: boolean;
      message: string;
      data: { sentCount: number };
    }>("/master-admin/announcements", payload);
  },

  async approveSuperAdmin(id: string) {
    return api.post<{
      success: boolean;
      message: string;
      data: SuperAdminRow;
    }>(`/master-admin/superadmins/${encodeURIComponent(id)}/approve`, {});
  },

  async rejectSuperAdmin(id: string) {
    return api.post<{
      success: boolean;
      message: string;
      data: SuperAdminRow;
    }>(`/master-admin/superadmins/${encodeURIComponent(id)}/reject`, {});
  },
};
