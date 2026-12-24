"use client";

import React, { useEffect, useState } from "react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import {
  Link2,
  Megaphone,
  MessageCircle,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Phone,
  Mail,
  Building2,
  Loader2,
  Unlink,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import {
  marketingSaasService,
  type MarketingSaasUser,
} from "@/components/Dashboard/OrderProcess/Amazon/OrderProcess/services/marketingSaas.service";
import {
  whatsappMessagingService,
  type WhatsAppMessagingUser,
} from "@/services/whatsappMessaging/whatsappMessaging.service";

export default function LinkAccountPage() {
  // Marketing SaaS State
  const [msaUser, setMsaUser] = useState<MarketingSaasUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  // WhatsApp Messaging State
  const [waUser, setWaUser] = useState<WhatsAppMessagingUser | null>(null);
  const [isCheckingWaAuth, setIsCheckingWaAuth] = useState(true);
  const [isRedirectingWa, setIsRedirectingWa] = useState(false);
  const [isDisconnectingWa, setIsDisconnectingWa] = useState(false);

  // Sync Marketing SaaS connection state across tabs and components
  useEffect(() => {
    return marketingSaasService.subscribeUser((user) => {
      setMsaUser(user);
    });
  }, []);

  // Sync WhatsApp Messaging connection state across tabs and components
  useEffect(() => {
    return whatsappMessagingService.subscribeUser((user) => {
      setWaUser(user);
    });
  }, []);

  // Verify existing sessions or handle redirect callbacks (?msa_code=... or ?wa_code=...)
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      if (typeof window === "undefined") return;

      marketingSaasService.clearLegacyLocalSession();

      const url = new URL(window.location.href);
      const msaCode = url.searchParams.get("msa_code");
      const waCode = url.searchParams.get("wa_code");
      const state = url.searchParams.get("state");

      if (msaCode || waCode) {
        url.searchParams.delete("msa_code");
        url.searchParams.delete("wa_code");
        url.searchParams.delete("state");
        window.history.replaceState({}, "", url.toString());
      }

      const initMarketingSaas = async () => {
        try {
          if (msaCode) {
            try {
              const user = await marketingSaasService.exchangeAuthCode(
                msaCode,
                state
              );
              if (!mounted) return;
              setMsaUser(user);
              toast.success(`Connected to Marketing SaaS as ${user.email}`);
            } catch (err: unknown) {
              if (!mounted) return;
              const msg =
                err instanceof Error
                  ? err.message
                  : "Failed to complete Marketing SaaS authentication.";
              toast.error(msg);
            }
            return;
          }

          try {
            const verifiedUser = await marketingSaasService.verifySession();
            if (mounted) {
              setMsaUser(verifiedUser);
            }
          } catch {
            if (mounted) {
              setMsaUser(null);
            }
          }
        } finally {
          if (mounted) {
            setIsCheckingAuth(false);
          }
        }
      };

      const initWhatsApp = async () => {
        try {
          if (waCode) {
            try {
              const user = await whatsappMessagingService.exchangeAuthCode(
                waCode,
                state
              );
              if (!mounted) return;
              setWaUser(user);
              toast.success(
                `Connected WhatsApp Messaging as ${user.fullName || user.email || user.phone}`
              );
            } catch (err: unknown) {
              if (!mounted) return;
              const msg =
                err instanceof Error
                  ? err.message
                  : "Failed to complete WhatsApp Messaging authentication.";
              toast.error(msg);
            }
            return;
          }

          try {
            const verifiedUser = await whatsappMessagingService.verifySession();
            if (mounted) {
              setWaUser(verifiedUser);
            }
          } catch {
            if (mounted) {
              setWaUser(null);
            }
          }
        } finally {
          if (mounted) {
            setIsCheckingWaAuth(false);
          }
        }
      };

      await Promise.all([initMarketingSaas(), initWhatsApp()]);
    };

    init();
    return () => {
      mounted = false;
    };
  }, []);

  const handleConnectMarketingSaas = () => {
    setIsRedirecting(true);
    marketingSaasService.redirectToMarketingSaas("login");
  };

  const confirmDisconnect = async (accountName: string): Promise<boolean> => {
    const isDark =
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark");

    const result = await Swal.fire({
      html: `
        <div class="flex flex-col items-center text-center">
          <div class="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200/80 shadow-xs dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/25">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="m18.84 12.25 1.72-1.71h-.02a5.004 5.004 0 0 0-.12-7.07 5.006 5.006 0 0 0-6.95 0l-1.72 1.71"/>
              <path d="m5.17 11.75-1.71 1.71a5.004 5.004 0 0 0 .12 7.07 5.006 5.006 0 0 0 6.95 0l1.71-1.71"/>
              <line x1="8" x2="8" y1="2" y2="5"/>
              <line x1="2" x2="5" y1="8" y2="8"/>
              <line x1="16" x2="16" y1="19" y2="22"/>
              <line x1="19" x2="22" y1="16" y2="16"/>
            </svg>
          </div>

          <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-[#0A0E1A] dark:text-white">
            Disconnect ${accountName}?
          </h2>

          <p class="mt-2.5 text-xs sm:text-sm leading-6 text-slate-500 dark:text-slate-400 max-w-sm">
            Are you sure you want to disconnect your ${accountName} account? You can reconnect it anytime from Link Account.
          </p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "Disconnect",
      cancelButtonText: "Cancel",
      reverseButtons: true,
      buttonsStyling: false,
      background: isDark ? "#0F1626" : "#ffffff",
      color: isDark ? "#ffffff" : "#0A0E1A",
      customClass: {
        popup:
          "!rounded-3xl !border !border-[#E7E0D2] !bg-white !p-6 sm:!p-8 !shadow-2xl dark:!border-white/[0.1] dark:!bg-[#0F1626] !max-w-md !w-full",
        htmlContainer: "!m-0 !p-0 !overflow-visible",
        actions:
          "!flex !items-center !justify-end !gap-3 !w-full !mt-6 !pt-4 !border-t !border-[#E7E0D2] dark:!border-white/[0.08]",
        cancelButton:
          "h-11 px-5 rounded-2xl border border-[#E2E5EA] bg-white text-[#0A0E1A] font-semibold text-sm hover:bg-[#F8F8F8] active:scale-[0.98] transition-all dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08] cursor-pointer",
        confirmButton:
          "h-11 px-6 rounded-2xl bg-rose-600 text-white font-semibold text-sm shadow-sm hover:bg-rose-700 active:scale-[0.98] transition-all cursor-pointer",
      },
    });

    return Boolean(result.isConfirmed);
  };

  const handleDisconnectMarketingSaas = async () => {
    const confirmed = await confirmDisconnect("Marketing SaaS");
    if (!confirmed) return;
    try {
      setIsDisconnecting(true);
      await marketingSaasService.logoutSession();
      setMsaUser(null);
      toast.success("Marketing SaaS account disconnected.");
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to disconnect Marketing SaaS account.";
      toast.error(msg);
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleConnectWhatsApp = () => {
    setIsRedirectingWa(true);
    whatsappMessagingService.redirectToWhatsAppLogin();
  };

  const handleDisconnectWhatsApp = async () => {
    const confirmed = await confirmDisconnect("WhatsApp Messaging");
    if (!confirmed) return;
    try {
      setIsDisconnectingWa(true);
      await whatsappMessagingService.logoutSession();
      setWaUser(null);
      toast.success("WhatsApp Messaging account disconnected.");
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to disconnect WhatsApp Messaging account.";
      toast.error(msg);
    } finally {
      setIsDisconnectingWa(false);
    }
  };

  return (
    <DashboardLayout title="Link Account">
      <div className="flex flex-col gap-6 font-sans max-w-[1600px] mx-auto min-h-0">
        {/* Page Header Card */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Link2 className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <h1 className="text-xl sm:text-2xl md:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Link Account
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                  Connect and manage your Marketing SaaS and WhatsApp Messaging accounts.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3 py-1.5 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>2 Integrations Available</span>
              </span>
            </div>
          </div>
        </div>

        {/* Account Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Card 1: Marketing SaaS Account */}
          <section className="flex flex-col justify-between rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 shadow-sm transition-all duration-200 hover:border-[#E8C16D]/50 hover:shadow-md dark:hover:border-[#F5C451]/40 dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
            <div className="space-y-5">
              {/* Card Header */}
              <div className="flex flex-col min-[425px]:flex-row min-[425px]:items-start justify-between gap-3 border-b border-[#E7E0D2] dark:border-white/[0.08] pb-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="grid h-11 w-11 sm:h-12 sm:w-12 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                    <Megaphone className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <h2 className="text-base sm:text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                      Marketing SaaS Account
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Sync orders, Excel sheets, and campaign workflows.
                    </p>
                  </div>
                </div>

                {isCheckingAuth ? (
                  <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.04] px-3 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Checking...
                  </span>
                ) : msaUser ? (
                  <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/40 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300 shrink-0">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    Not Connected
                  </span>
                )}
              </div>

              {/* Connection Details / Status */}
              {isCheckingAuth ? (
                <div className="flex min-h-[160px] flex-col items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-6 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                  <p className="mt-2.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                    Checking Marketing SaaS connection...
                  </p>
                </div>
              ) : msaUser ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 shrink-0">
                        <UserCheck className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Connected Account
                        </p>
                        <p className="text-sm font-bold text-[#0A0E1A] dark:text-white truncate">
                          {msaUser.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-200/70 dark:border-emerald-800/30 text-xs text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#080B11] px-2.5 py-1 border border-emerald-200/70 dark:border-white/[0.08] font-medium">
                        <Mail className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{msaUser.email}</span>
                      </span>
                      {msaUser.name && (
                        <span className="inline-flex items-center rounded-lg bg-white dark:bg-[#080B11] px-2.5 py-1 border border-emerald-200/70 dark:border-white/[0.08] font-medium">
                          {msaUser.name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-5 text-center space-y-2">
                  <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-white dark:bg-[#0A0E1A] text-[#B88728] dark:text-[#E8C16D] border border-slate-200 dark:border-white/[0.08] shadow-xs">
                    <Megaphone className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-bold text-[#0A0E1A] dark:text-white">
                    No Marketing SaaS Account Linked
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    Connect your Marketing SaaS account to enable Excel uploads and order matching across Amazon Order Process and Missing Orders.
                  </p>
                </div>
              )}

              {/* Info Summary Box */}
              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-3.5 sm:p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                  Included Capabilities
                </p>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Direct Excel &amp; order matching upload from Order Process</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Single sign-on session status across dashboard modules</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="mt-6 pt-4 border-t border-[#E7E0D2] dark:border-white/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3">
              {msaUser ? (
                <button
                  type="button"
                  disabled={isDisconnecting || isCheckingAuth}
                  onClick={handleDisconnectMarketingSaas}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50/70 dark:bg-red-950/30 px-5 text-xs sm:text-sm font-bold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  {isDisconnecting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Disconnecting...</span>
                    </>
                  ) : (
                    <>
                      <Unlink className="h-4 w-4" />
                      <span>Disconnect</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isCheckingAuth || isRedirecting}
                  onClick={handleConnectMarketingSaas}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm transition active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  {isRedirecting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    <>
                      <span>Connect Account</span>
                      <ExternalLink className="h-4 w-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </section>

          {/* Card 2: WhatsApp Messaging Account */}
          <section className="flex flex-col justify-between rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 shadow-sm transition-all duration-200 hover:border-emerald-300 hover:shadow-md dark:hover:border-emerald-500/40 dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
            <div className="space-y-5">
              {/* Card Header */}
              <div className="flex flex-col min-[425px]:flex-row min-[425px]:items-start justify-between gap-3 border-b border-[#E7E0D2] dark:border-white/[0.08] pb-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="grid h-11 w-11 sm:h-12 sm:w-12 place-items-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-900/40 shrink-0">
                    <MessageCircle className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <h2 className="text-base sm:text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                      WhatsApp Messaging Account
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Send order alerts, invoices, and customer updates.
                    </p>
                  </div>
                </div>

                {isCheckingWaAuth ? (
                  <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.04] px-3 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Checking...
                  </span>
                ) : waUser ? (
                  <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/40 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300 shrink-0">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    Not Connected
                  </span>
                )}
              </div>

              {/* Connection Details / Status */}
              {isCheckingWaAuth ? (
                <div className="flex min-h-[160px] flex-col items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-6 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-600 dark:text-emerald-400" />
                  <p className="mt-2.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                    Checking WhatsApp Messaging connection...
                  </p>
                </div>
              ) : waUser ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 shrink-0">
                        <UserCheck className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Connected WhatsApp Account
                        </p>
                        <p className="text-sm font-bold text-[#0A0E1A] dark:text-white truncate">
                          {waUser.fullName || waUser.email || waUser.phone}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-200/70 dark:border-emerald-800/30 text-xs text-slate-600 dark:text-slate-300">
                      {waUser.email && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#080B11] px-2.5 py-1 border border-emerald-200/70 dark:border-white/[0.08] font-medium">
                          <Mail className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{waUser.email}</span>
                        </span>
                      )}
                      {waUser.phone && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#080B11] px-2.5 py-1 border border-emerald-200/70 dark:border-white/[0.08] font-medium">
                          <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{waUser.phone}</span>
                        </span>
                      )}
                      {waUser.businessName && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#080B11] px-2.5 py-1 border border-emerald-200/70 dark:border-white/[0.08] font-medium">
                          <Building2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{waUser.businessName}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-5 text-center space-y-2">
                  <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-white dark:bg-[#0A0E1A] text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-white/[0.08] shadow-xs">
                    <MessageCircle className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-bold text-[#0A0E1A] dark:text-white">
                    No WhatsApp Messaging Account Linked
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    Connect your WhatsApp Messaging account to enable automated dispatch alerts, AWB tracking, and invoice notifications.
                  </p>
                </div>
              )}

              {/* Info Summary Box */}
              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-3.5 sm:p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Included Capabilities
                </p>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Automated dispatch, AWB tracking, and invoice notifications</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Template-based WhatsApp Business messaging support</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="mt-6 pt-4 border-t border-[#E7E0D2] dark:border-white/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3">
              {waUser ? (
                <button
                  type="button"
                  disabled={isDisconnectingWa || isCheckingWaAuth}
                  onClick={handleDisconnectWhatsApp}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50/70 dark:bg-red-950/30 px-5 text-xs sm:text-sm font-bold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  {isDisconnectingWa ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Disconnecting...</span>
                    </>
                  ) : (
                    <>
                      <Unlink className="h-4 w-4" />
                      <span>Disconnect</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isCheckingWaAuth || isRedirectingWa}
                  onClick={handleConnectWhatsApp}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm transition active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  {isRedirectingWa ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    <>
                      <span>Connect WhatsApp Account</span>
                      <ExternalLink className="h-4 w-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
}
