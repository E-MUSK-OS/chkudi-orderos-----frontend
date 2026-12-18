"use client";

import React, { useState } from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import {
  Plus,
  RefreshCw,
  Store,
  Warehouse,
  History,
  ShieldCheck,
  ShoppingCart,
  AlertCircle,
} from "lucide-react";

export default function MyntraIntegration() {
  const [activeTab, setActiveTab] = useState<"accounts" | "history" | "security">("accounts");
  const [isSetupModalOpen, setIsSetupModalOpen] = useState(false);

  // UI-only local form state for Private Seller Setup modal
  const [merchantId, setMerchantId] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [gatewayUrl, setGatewayUrl] = useState("http://pretrtest-neo.myntapi.com");
  const [partnerName, setPartnerName] = useState("");

  const handleCloseSetup = () => {
    setIsSetupModalOpen(false);
  };

  return (
    <DashboardLayout title="Myntra SP-API Integration">
      <div className="space-y-6">
        {/* Hero Card */}
        <div className="rounded-3xl border border-[#E7E0D2] bg-white p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 max-w-2xl">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Store className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#C89B3C] dark:text-[#F5C451]">
                    Official Partner &amp; PPMP API
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                    <ShieldCheck size={12} /> India
                  </span>
                </div>
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Myntra Marketplace Integration
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Connect Myntra PPMP or Partner API seller accounts. Authorize each merchant account separately.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                fullWidth={false}
                className="h-11 px-3.5 rounded-2xl"
                title="Refresh data"
              >
                <RefreshCw size={16} />
              </Button>

              <Button
                fullWidth={false}
                className="h-11 px-5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2"
                onClick={() => setIsSetupModalOpen(true)}
              >
                <Plus size={18} />
                <span>Private seller setup</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Connection Cards */}
        <section className="space-y-3 text-sm text-slate-900 dark:text-white" aria-label="Myntra connections">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#E7E0D2] bg-white p-5 dark:border-white/10 dark:bg-[#0F1626]">
              <Store className="text-amber-600" size={24} />
              <div className="min-w-44 flex-1">
                <h2 className="font-bold">PPMP Seller Portal</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Customer orders, labels, invoices and picklists
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSetupModalOpen(true)}
                className="rounded-xl bg-[#F5C451] px-4 py-2 font-semibold text-slate-950 hover:bg-[#e8b642] transition-colors cursor-pointer"
              >
                Connect PPMP
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#E7E0D2] bg-white p-5 dark:border-white/10 dark:bg-[#0F1626]">
              <Warehouse className="text-amber-600" size={24} />
              <div className="min-w-44 flex-1">
                <h2 className="font-bold">Partner Warehouse</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Inventory updates, returns and warehouse sync
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSetupModalOpen(true)}
                className="rounded-xl bg-[#F5C451] px-4 py-2 font-semibold text-slate-950 hover:bg-[#e8b642] transition-colors cursor-pointer"
              >
                Connect Partner
              </button>
            </div>
          </div>
        </section>

        <h2 className="text-sm font-bold dark:text-white">Myntra Partner overview</h2>

        {/* KPI Overview Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-[#E7E0D2] bg-white p-4 sm:p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Connected Sellers
              </span>
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
                <Store size={18} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-[#0A0E1A] dark:text-white">
                0 / 0
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] bg-white p-4 sm:p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Total Synced Orders
              </span>
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                <ShoppingCart size={18} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-[#0A0E1A] dark:text-white">
                0
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Lifetime</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] bg-white p-4 sm:p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Last Sync Cycle
              </span>
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                <RefreshCw size={18} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-[#0A0E1A] dark:text-white">
                Never
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Automated</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] bg-white p-4 sm:p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Saved connection status
              </span>
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500">
                <AlertCircle size={18} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-[#0A0E1A] dark:text-white">
                Not connected
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">SP-API</span>
            </div>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-2 border-b border-[#E7E0D2] dark:border-white/[0.08] pb-1">
          <button
            type="button"
            onClick={() => setActiveTab("accounts")}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-all border-b-2 -mb-[5px] cursor-pointer ${
              activeTab === "accounts"
                ? "border-amber-600 text-amber-700 dark:border-amber-400 dark:text-amber-400"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <Store size={16} />
            <span>Seller accounts (0)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-all border-b-2 -mb-[5px] cursor-pointer ${
              activeTab === "history"
                ? "border-amber-600 text-amber-700 dark:border-amber-400 dark:text-amber-400"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <History size={16} />
            <span>Sync History &amp; Logs</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("security")}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-all border-b-2 -mb-[5px] cursor-pointer ${
              activeTab === "security"
                ? "border-amber-600 text-amber-700 dark:border-amber-400 dark:text-amber-400"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <ShieldCheck size={16} />
            <span>Security</span>
          </button>
        </div>

        {/* Tab 1: Accounts View */}
        {activeTab === "accounts" && (
          <div className="flex min-h-[300px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#E7E0D2] bg-[#FAF8F5] p-8 text-center dark:border-white/[0.08] dark:bg-white/[0.02]">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-amber-200 bg-amber-50 p-3 text-amber-600 dark:border-amber-500/20 dark:bg-amber-500/10">
              <Store size={32} />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#0A0E1A] dark:text-white">
              No Myntra Seller Accounts Connected
            </h3>
            <p className="mt-1.5 max-w-sm text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Choose Connect PPMP or Private seller setup above to configure your Myntra merchant credentials.
            </p>
            <div className="mt-5">
              <Button
                fullWidth={false}
                className="h-11 px-6 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2"
                onClick={() => setIsSetupModalOpen(true)}
              >
                <Plus size={18} />
                <span>Private seller setup</span>
              </Button>
            </div>
          </div>
        )}

        {/* Tab 2: Sync History View */}
        {activeTab === "history" && (
          <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white p-4 sm:p-6 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#0A0E1A] dark:text-white">
                  Synchronization Audit Log
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Comprehensive audit trail of automated webhook events and manual API sync cycles.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                fullWidth={false}
                className="h-10 sm:h-11 px-3 rounded-2xl text-xs"
              >
                <RefreshCw size={13} />
                <span>Refresh Logs</span>
              </Button>
            </div>

            <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#E7E0D2] bg-[#FAF8F5] p-6 text-center dark:border-white/[0.08] dark:bg-white/[0.02]">
              <History size={28} className="text-slate-400 dark:text-slate-500" />
              <p className="mt-2.5 text-sm font-bold text-[#0A0E1A] dark:text-white">
                No sync logs recorded yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Myntra order webhooks and manual sync activity will appear here.
              </p>
            </div>
          </div>
        )}

        {/* Tab 3: Security & Architecture Specs */}
        {activeTab === "security" && (
          <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white p-5 sm:p-7 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626] space-y-6">
            <div>
              <h3 className="text-lg font-bold text-[#0A0E1A] dark:text-white flex items-center gap-2">
                <ShieldCheck size={20} className="text-emerald-500" />
                Myntra account access
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                This integration is designed following Myntra PPMP &amp; Partner API Security Guidelines and Data Protection Policy.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 text-xs sm:text-sm">
              <div className="rounded-2xl border border-slate-200 bg-[#FAF8F5] p-5 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <h4 className="font-bold text-[#0A0E1A] dark:text-white mb-2">
                  1. Token Security &amp; Credential Protection
                </h4>
                <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
                  Merchant secret keys, access tokens, and refresh tokens are stored securely per workspace. No plaintext secrets are committed or exposed in client logs.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-[#FAF8F5] p-5 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <h4 className="font-bold text-[#0A0E1A] dark:text-white mb-2">
                  2. Account authorization
                </h4>
                <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
                  Workspace owners authorize each Myntra merchant account using Partner API credentials or stage testing gateways.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-[#FAF8F5] p-5 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <h4 className="font-bold text-[#0A0E1A] dark:text-white mb-2">
                  3. Webhook Verification &amp; Token Refresh
                </h4>
                <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
                  Outbound order webhooks validate API keys and automatically refresh expired Myntra access tokens without interrupting order processing.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-[#FAF8F5] p-5 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <h4 className="font-bold text-[#0A0E1A] dark:text-white mb-2">
                  4. Non-Destructive Multi-Tenant Architecture
                </h4>
                <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
                  Multi-account isolation ensures each seller&apos;s orders, picklists, and SKU mappings are partitioned by user and workspace.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* UI-Only Private Seller Setup Modal */}
      <Modal
        open={isSetupModalOpen}
        onClose={handleCloseSetup}
        title="Private Myntra Seller Setup"
        description="Configure your Myntra PPMP / Partner API merchant credentials."
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" fullWidth={false} onClick={handleCloseSetup}>
              Cancel
            </Button>
            <Button fullWidth={false} onClick={handleCloseSetup}>
              Save Credentials
            </Button>
          </div>
        }
      >
        <div className="space-y-4 p-1">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#0A0E1A] dark:text-white">
              Merchant ID
            </label>
            <input
              type="text"
              value={merchantId}
              onChange={(e) => setMerchantId(e.target.value)}
              placeholder="e.g. ASAAESFA"
              className="h-11 w-full rounded-2xl border border-[#E7E0D2] bg-white px-3.5 text-xs sm:text-sm text-[#0A0E1A] placeholder:text-slate-400 focus:border-[#E8C16D] focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#0A0E1A] dark:text-white">
              Secret Key
            </label>
            <input
              type="password"
              value={secretKey}
              onChange={(e) => setSecretKey(e.target.value)}
              placeholder="Enter Myntra secret_key"
              className="h-11 w-full rounded-2xl border border-[#E7E0D2] bg-white px-3.5 text-xs sm:text-sm text-[#0A0E1A] placeholder:text-slate-400 focus:border-[#E8C16D] focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#0A0E1A] dark:text-white">
              Gateway Domain
            </label>
            <input
              type="text"
              value={gatewayUrl}
              onChange={(e) => setGatewayUrl(e.target.value)}
              placeholder="http://pretrtest-neo.myntapi.com"
              className="h-11 w-full rounded-2xl border border-[#E7E0D2] bg-white px-3.5 text-xs sm:text-sm text-[#0A0E1A] placeholder:text-slate-400 focus:border-[#E8C16D] focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#0A0E1A] dark:text-white">
              Mocking Partner Name (Stage Testing)
            </label>
            <input
              type="text"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              placeholder="Optional mocking-partner-name header"
              className="h-11 w-full rounded-2xl border border-[#E7E0D2] bg-white px-3.5 text-xs sm:text-sm text-[#0A0E1A] placeholder:text-slate-400 focus:border-[#E8C16D] focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
            />
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
