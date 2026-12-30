"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  Loader2,
  LogIn,
  Package,
  Receipt,
  ShoppingCart,
  Users,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import { masterAdminService } from "@/services/masterAdmin.service";
import { socket } from "@/lib/socket";
import {
  getFirstAllowedRoute,
  setCurrentUserPermissions,
} from "@/utils/pagePermissions";
import { toast } from "sonner";

interface Props {
  superAdminId: string | null;
  onClose: () => void;
}

type TabKey =
  | "overview"
  | "team"
  | "catalog"
  | "orders"
  | "accounting"
  | "logs";

export default function SuperAdminDetailModal({ superAdminId, onClose }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<TabKey>("overview");

  const handleImpersonateTeamUser = async (u: any) => {
    try {
      setImpersonatingId(u.id);
      const res = await masterAdminService.impersonate(u.id);
      localStorage.setItem("masterAdminSupportMode", "1");
      setCurrentUserPermissions(res.user);
      if (socket.connected) socket.disconnect();
      socket.connect();
      toast.success(`Switched to ${u.fullName} (Support Mode).`);
      onClose();
      router.push(getFirstAllowedRoute(res.user) || "/dashboard");
    } catch (err: any) {
      toast.error(err?.message || "Failed to login as user.");
    } finally {
      setImpersonatingId(null);
    }
  };

  useEffect(() => {
    if (!superAdminId) {
      setData(null);
      return;
    }
    setTab("overview");
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const res = await masterAdminService.getSuperAdminDetails(superAdminId);
        if (active) setData(res);
      } catch (err: any) {
        toast.error(err?.message || "Failed to load SuperAdmin details.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [superAdminId]);

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: "overview", label: "Overview", icon: <Building2 className="h-3.5 w-3.5" /> },
    { key: "team", label: "Team & Sessions", icon: <Users className="h-3.5 w-3.5" /> },
    { key: "catalog", label: "Catalog & Stock", icon: <Package className="h-3.5 w-3.5" /> },
    { key: "orders", label: "Orders & Channels", icon: <ShoppingCart className="h-3.5 w-3.5" /> },
    { key: "accounting", label: "Accounting", icon: <Receipt className="h-3.5 w-3.5" /> },
    { key: "logs", label: "Activity Logs", icon: <Activity className="h-3.5 w-3.5" /> },
  ];

  const profile = data?.profile;

  return (
    <Modal
      open={Boolean(superAdminId)}
      onClose={onClose}
      size="xl"
      title={profile ? `${profile.fullName} — Workspace Data` : "SuperAdmin Details"}
      description={profile ? `${profile.email}${profile.company ? ` • ${profile.company}` : ""}` : ""}
      contentClassName="!max-w-5xl !max-h-[88dvh] flex flex-col"
    >
      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#B88728]" />
          <span>Loading workspace data...</span>
        </div>
      ) : !data ? null : (
        <div className="flex flex-col gap-4 min-h-0">
          {/* Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-[#E7E0D2] dark:border-white/[0.08] pb-3">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  tab === t.key
                    ? "bg-[#E8C16D] text-[#0A0E1A]"
                    : "bg-[#FAF8F4] dark:bg-[#080B11] text-slate-600 dark:text-slate-300 border border-[#E7E0D2] dark:border-white/[0.08] hover:border-[#E8C16D]"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="overflow-y-auto max-h-[58dvh] pr-1 space-y-4 custom-scrollbar">
            {tab === "overview" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <StatBox label="Plan" value={profile.planName || "Free"} />
                  <StatBox
                    label="Plan Expiry"
                    value={
                      profile.planExpiresAt
                        ? new Date(profile.planExpiresAt).toLocaleDateString()
                        : "No Expiry"
                    }
                  />
                  <StatBox
                    label="Max Users"
                    value={profile.maxUsers ?? "Unlimited"}
                  />
                  <StatBox
                    label="Max Warehouses"
                    value={profile.maxWarehouses ?? "Unlimited"}
                  />
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Companies ({data.companies?.length || 0})
                  </h4>
                  {data.companies?.length ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {data.companies.map((c: any) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3 text-xs bg-[#FAF8F4] dark:bg-[#080B11]"
                        >
                          <div className="font-bold text-[#0A0E1A] dark:text-white">
                            {c.name}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            GST: {c.gstNo || "-"} • Branches: {c.branches?.length || 0}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No companies configured.</p>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Warehouses ({data.warehouses?.length || 0})
                  </h4>
                  {data.warehouses?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {data.warehouses.map((w: any) => (
                        <span
                          key={w.id}
                          className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] px-3 py-1.5 text-xs font-semibold bg-white dark:bg-[#080B11]"
                        >
                          {w.name} {w.code ? `(${w.code})` : ""}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No warehouses found.</p>
                  )}
                </div>
              </div>
            )}

            {tab === "team" && (
              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Team Users ({data.teamUsers?.length || 0})
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D]">
                        <tr>
                          <th className="px-3 py-2">Name</th>
                          <th className="px-3 py-2">Email</th>
                          <th className="px-3 py-2">Role</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                        {data.teamUsers?.length ? (
                          data.teamUsers.map((u: any) => (
                            <tr key={u.id}>
                              <td className="px-3 py-2 font-semibold">{u.fullName}</td>
                              <td className="px-3 py-2 text-slate-500">{u.email}</td>
                              <td className="px-3 py-2">{u.role}</td>
                              <td className="px-3 py-2">
                                {u.isLocked
                                  ? "Locked"
                                  : u.isActive
                                    ? "Active"
                                    : "Inactive"}
                              </td>
                              <td className="px-3 py-2 text-right">
                                <button
                                  type="button"
                                  disabled={!u.isActive || u.isLocked || impersonatingId === u.id}
                                  onClick={() => handleImpersonateTeamUser(u)}
                                  title="Login As User (Support Mode)"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#E8C16D]/60 bg-[#FEFAEE] dark:bg-[#080B11] px-2.5 py-1 text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] disabled:opacity-40 transition-colors cursor-pointer"
                                >
                                  <LogIn className="h-3 w-3" />
                                  <span>{impersonatingId === u.id ? "Switching..." : "Login As"}</span>
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="px-3 py-4 text-center text-slate-500">
                              No team users.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    VMS Operators ({data.operators?.length || 0}) • Active Sessions ({data.activeSessions?.length || 0})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {data.operators?.map((op: any) => (
                      <span
                        key={op.id}
                        className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] px-3 py-1.5 text-xs"
                      >
                        {op.name} (@{op.username})
                      </span>
                    ))}
                    {!data.operators?.length && (
                      <p className="text-xs text-slate-500">No operators.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === "catalog" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <StatBox label="Products" value={data.summary.catalog.productCount} />
                  <StatBox label="Variants" value={data.summary.catalog.variantCount} />
                  <StatBox label="Materials" value={data.summary.catalog.materialCount} />
                  <StatBox label="Racks" value={data.summary.catalog.rackCount} />
                  <StatBox
                    label="Available Stock"
                    value={data.summary.catalog.availableStock}
                  />
                  <StatBox label="Total Stock" value={data.summary.catalog.totalStock} />
                </div>

                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Recent Products
                </h4>
                <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D]">
                      <tr>
                        <th className="px-3 py-2">Master SKU</th>
                        <th className="px-3 py-2">Name</th>
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2">Variants</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                      {data.recentProducts?.length ? (
                        data.recentProducts.map((p: any) => (
                          <tr key={p.id}>
                            <td className="px-3 py-2 font-bold">{p.masterSku}</td>
                            <td className="px-3 py-2">{p.name}</td>
                            <td className="px-3 py-2 text-slate-500">{p.category || "-"}</td>
                            <td className="px-3 py-2">{p.variantsCount}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                            No products.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "orders" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <StatBox label="Total Orders" value={data.summary.orders.totalOrders} />
                  <StatBox label="Amazon Orders" value={data.summary.orders.amazonOrderCount} />
                  <StatBox label="Flipkart Orders" value={data.summary.orders.flipkartOrderCount} />
                  <StatBox label="Myntra Orders" value={data.summary.orders.myntraOrderCount} />
                  <StatBox label="Web/Direct Orders" value={data.summary.orders.orderCount} />
                  <StatBox label="VMS Scans" value={data.summary.orders.vmsScanCount} />
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Marketplaces ({data.marketplaces?.length || 0}) & Webstores ({data.webstores?.length || 0})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {data.marketplaces?.map((m: any) => (
                      <span
                        key={m.id}
                        className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] px-3 py-1.5 text-xs font-semibold"
                      >
                        {m.marketplace} ({m.status})
                      </span>
                    ))}
                    {data.webstores?.map((w: any) => (
                      <span
                        key={w.id}
                        className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 px-3 py-1.5 text-xs font-semibold"
                      >
                        Webstore: {w.storeName}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "accounting" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <StatBox label="Sales Invoices" value={data.summary.accounting.salesInvoiceCount} />
                  <StatBox label="Purchase Invoices" value={data.summary.accounting.purchaseInvoiceCount} />
                  <StatBox label="Sales Orders" value={data.summary.accounting.salesOrderCount} />
                  <StatBox label="Purchase Orders" value={data.summary.accounting.purchaseOrderCount} />
                  <StatBox label="Bank Vouchers" value={data.summary.accounting.bankVoucherCount} />
                  <StatBox label="Cash Vouchers" value={data.summary.accounting.cashVoucherCount} />
                  <StatBox label="Journal Vouchers" value={data.summary.accounting.journalVoucherCount} />
                  <StatBox label="Parties" value={data.summary.accounting.partyCount} />
                </div>

                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Recent Sales Invoices
                </h4>
                <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D]">
                      <tr>
                        <th className="px-3 py-2">Invoice No</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Grand Total</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                      {data.recentSalesInvoices?.length ? (
                        data.recentSalesInvoices.map((inv: any) => (
                          <tr key={inv.id}>
                            <td className="px-3 py-2 font-bold">{inv.invoiceNo}</td>
                            <td className="px-3 py-2">
                              {new Date(inv.invoiceDate).toLocaleDateString()}
                            </td>
                            <td className="px-3 py-2">₹{Number(inv.grandTotal || 0).toFixed(2)}</td>
                            <td className="px-3 py-2">{inv.paymentStatus}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                            No sales invoices.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "logs" && (
              <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D]">
                    <tr>
                      <th className="px-3 py-2">Time</th>
                      <th className="px-3 py-2">Actor</th>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                    {data.recentActivityLogs?.length ? (
                      data.recentActivityLogs.map((log: any) => (
                        <tr key={log.id}>
                          <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td className="px-3 py-2 font-semibold">{log.actorName || log.actorEmail}</td>
                          <td className="px-3 py-2">{log.action}</td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                            {log.description || log.path}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                          No activity logs.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#080B11] p-3">
      <div className="text-[11px] font-semibold text-slate-500">{label}</div>
      <div className="text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white mt-0.5">
        {value}
      </div>
    </div>
  );
}
