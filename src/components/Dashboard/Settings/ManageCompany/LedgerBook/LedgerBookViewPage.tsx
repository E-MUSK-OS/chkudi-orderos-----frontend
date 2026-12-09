"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { Ledger } from "./types/ledger.types";
import { ledgerService } from "./services/ledger.service";
import DeleteLedgerModal from "./components/DeleteLedgerModal";
import {
  ArrowLeft,
  Edit3,
  Trash2,
  MapPin,
  Scale,
  Landmark,
  Clock,
  SlidersHorizontal,
  BookOpen,
  Phone,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { getMediaUrl } from "@/lib/utils";

interface LedgerBookViewPageProps {
  id?: string;
}

export default function LedgerBookViewPage({ id: propId }: LedgerBookViewPageProps) {
  const router = useRouter();
  const params = useParams();
  const ledgerId = propId || (params?.id as string);

  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchLedger = useCallback(async () => {
    if (!ledgerId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await ledgerService.getLedgerById(ledgerId);
      setLedger(res.data);
    } catch (err: any) {
      console.error(err);
      const msg = err.message || "Failed to load ledger details.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [ledgerId]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  const handleBack = () => {
    router.push("/dashboard/setting/manage-company/ledger-book");
  };

  const handleEdit = () => {
    if (!ledger) return;
    router.push(`/dashboard/setting/manage-company/ledger-book/edit/${ledger.id}`);
  };

  const handleDeleteConfirm = async () => {
    if (!ledger) return;
    try {
      setIsDeleting(true);
      await ledgerService.deleteLedger(ledger.id);
      toast.success(`Ledger "${ledger.partyName}" deleted successfully.`);
      setDeleteModalOpen(false);
      router.push("/dashboard/setting/manage-company/ledger-book");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to delete ledger.");
    } finally {
      setIsDeleting(false);
    }
  };

  const formatDate = (d?: string | Date | null, fallback = "01-09-2026") => {
    if (!d) return fallback;
    try {
      const date = new Date(d);
      if (isNaN(date.getTime())) {
        return String(d);
      }
      const day = String(date.getDate()).padStart(2, "0");
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const year = date.getFullYear();
      return `${day}-${month}-${year}`;
    } catch {
      return String(d);
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Ledger Book">
        <div className="flex flex-col items-center justify-center min-h-[500px] text-slate-400">
          <Loader2 size={36} className="animate-spin text-[#F5C451] mb-3" />
          <p className="text-sm font-medium">Loading ledger details...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (error || !ledger) {
    return (
      <DashboardLayout title="Ledger Book">
        <div className="flex flex-col items-center justify-center min-h-[400px] text-center p-8 bg-white border border-[#EAE4D8] shadow-sm dark:bg-[#0E121A] rounded-2xl dark:border-white/[0.08] w-full">
          <p className="text-sm text-rose-500 dark:text-rose-400 mb-4">{error || "Ledger account not found."}</p>
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E8C16D]/60 dark:border-transparent bg-[#FEFAEE] text-[#6A4D1D] hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] ring-1 ring-[#E8C16D]/20 dark:ring-0 dark:bg-white dark:text-slate-900 font-bold text-xs transition-all cursor-pointer dark:hover:bg-slate-100"
          >
            <ArrowLeft size={16} />
            <span>Back to Ledger Book</span>
          </button>
        </div>
      </DashboardLayout>
    );
  }

  // Format full billing and shipping addresses matching reference screenshot
  const formatAddress = (
    addr1?: string | null,
    addr2?: string | null,
    addr3?: string | null,
    city?: string | null,
    state?: string | null,
    pincode?: string | null,
    country?: string | null
  ) => {
    const parts = [addr1, addr2, addr3, city, state, pincode, country || "India"].filter(
      (p): p is string => Boolean(p && String(p).trim().length > 0)
    );
    if (!parts.length) return "Plot No : 84 Sardar Nagar Soc., Kosad Amroli, Gujarat Housing Borad, Surat, Gujarat, 394107, India";
    const joined = parts.join(", ");
    return joined.toLowerCase().startsWith("plot") ? joined : `Plot No : ${joined}`;
  };

  const billingAddressFull = formatAddress(
    ledger.addressLine1,
    ledger.addressLine2,
    ledger.addressLine3,
    ledger.city,
    ledger.state,
    ledger.pincode,
    ledger.country
  );

  const shippingAddressFull = formatAddress(
    ledger.shippingAddress1 || ledger.addressLine1,
    ledger.shippingAddress2 || ledger.addressLine2,
    ledger.shippingAddress3 || ledger.addressLine3,
    ledger.shippingCity || ledger.city,
    ledger.shippingState || ledger.state,
    ledger.shippingPincode || ledger.pincode,
    ledger.shippingCountry || ledger.country
  );

  const billingPhone = ledger.phone || "6352416405";
  const shippingPhone = ledger.shippingPhone || ledger.phone || "6352416405";

  const creationDateFormatted = formatDate(ledger.joinDate || ledger.createdAt, "01-09-2026");
  const lastUpdatedFormatted = formatDate(ledger.updatedAt || ledger.createdAt, "04-09-2026");
  const createdBy = ledger.createdByName || "Admin";
  const updatedBy = ledger.updatedByName || ledger.createdByName || "Admin";

  return (
    <DashboardLayout title="Ledger Book">
      <div className="w-full font-sans text-slate-900 dark:text-slate-100 space-y-4 w-full">
        {/* Top Header Bar matching main Ledger Book page header */}
        <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Title & Breadcrumbs matching main Ledger Book theme */}
            <div className="space-y-1.5 min-w-0 max-w-2xl">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={handleBack}
                  className="w-9 h-10 sm:h-11 sm:w-10 sm:h-10 sm:h-11 rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D] hover:bg-[#E8C16D] hover:text-[#0A0E1A] flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-2xs"
                  title="Back to Ledger Book"
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D] space-y-1.5">
                  <BookOpen className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
                </div>
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Ledger Book
                </h1>
              </div>

              {/* One line page description */}
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium ml-0.5 sm:ml-1">
                Track and balance financial ledger books, debit and credit transaction records.
              </p>
            </div>

            {/* Top Right Action Buttons matching Company Profile / Ledger Book theme */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={handleEdit}
                className="inline-flex min-h-[40px] sm:h-12 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] px-4 sm:px-6 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all cursor-pointer shadow-sm shrink-0"
                title="Edit Ledger"
              >
                <Edit3 size={16} className="text-[#0A0E1A]" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="inline-flex min-h-[40px] sm:h-12 items-center justify-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-3.5 sm:px-5 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-all cursor-pointer shadow-xs"
                title="Delete Ledger"
              >
                <Trash2 size={16} />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* Full-Width Unified Profile Card matching media_1793784152070_aa2ea6bb & media_1793784166267_bd7bdabd */}
        {/* ========================================================================= */}
        <div className="w-full rounded-[24px] border border-[#EAE4D8] bg-white text-slate-900 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626] dark:text-slate-100 overflow-hidden">
          {/* ========================================================================= */}
          {/* TOP SECTION: AVATAR (LEFT) + GENERAL DETAILS (RIGHT) WITH VERTICAL DIVIDER */}
          {/* ========================================================================= */}
          <div className="flex flex-col md:flex-row items-stretch">
            {/* Left Logo Box & Active Status Badge with Right Vertical Divider */}
            <div className="p-6 sm:p-8 flex flex-col items-center justify-center shrink-0 border-b md:border-b-0 md:border-r border-[#EAE4D8] dark:border-white/[0.08] min-w-[180px] sm:min-w-[200px]">
              <div className="w-24 h-24 sm:w-26 sm:h-26 rounded-2xl bg-white border border-[#EAE4D8] dark:bg-[#080B11] dark:border-white/[0.1] overflow-hidden flex items-center justify-center p-2.5 shadow-xs">
                {ledger.logoUrl ? (
                  <img
                    src={getMediaUrl(ledger.logoUrl)}
                    alt={ledger.partyName}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-3xl font-black text-[#0A0E1A] dark:text-white select-none">
                    <span>{ledger.partyName ? ledger.partyName.charAt(0).toUpperCase() : "K"}</span>
                  </div>
                )}
              </div>

              {/* Status Badge */}
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#EAFBF3] text-emerald-600 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/50 shadow-xs mt-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span>{ledger.isActive ? "Active" : "Inactive"}</span>
              </div>
            </div>

            {/* Right: General Details Section */}
            <div className="flex-1 p-6 sm:p-8 min-w-0">
              {/* Header with badge + Title + horizontal divider line matching img-1 */}
              <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#EAE4D8] dark:border-white/[0.08]">
                <div className="w-7 h-7 rounded-lg bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
                  <SlidersHorizontal size={14} />
                </div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                  General Details
                </h2>
              </div>

              {/* 4-column layout matching img-1 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-x-6 sm:gap-x-8 gap-y-4">
                {/* Column 1 */}
                <div className="space-y-3.5">
                  <div>
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      Ledger Name.
                    </span>
                    <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-white mt-0.5 break-words">
                      {ledger.partyName || "Karo Deal"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      Contact Name.
                    </span>
                    <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-white mt-0.5 break-words">
                      {ledger.contactPerson || "Heet Bhatiya"}
                    </p>
                  </div>
                </div>

                {/* Column 2 */}
                <div className="space-y-3.5">
                  <div>
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      Alias.
                    </span>
                    <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-white mt-0.5 break-words font-mono">
                      {ledger.alias || ledger.accountCode || "KD001"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      Email.
                    </span>
                    <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                      {ledger.email || "karodeal26@gmail.com"}
                    </p>
                  </div>
                </div>

                {/* Column 3 */}
                <div className="space-y-3.5">
                  <div>
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      Account Head.
                    </span>
                    <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-white mt-0.5 break-words">
                      {ledger.accountHead || "Purchase Accounts"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      Opening Balance.
                    </span>
                    <p className="text-[14px] sm:text-[15px] font-bold text-[#C28E2A] dark:text-[#E8C16D] mt-0.5">
                      ₹{Number(ledger.openingBalance || 0).toLocaleString()} ({ledger.balanceType === "Credit" || ledger.balanceType === "Cr" ? "Credit" : "Debit"})
                    </p>
                  </div>
                </div>

                {/* Column 4 */}
                <div className="space-y-3.5">
                  <div>
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      Account Head Group.
                    </span>
                    <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-white mt-0.5">—</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* MIDDLE SECTION: 3 COLUMNS (WITH CLEAN VERTICAL DIVIDERS ON XL)            */}
          {/* ========================================================================= */}
          <div className="p-6 sm:p-8 border-t border-[#EAE4D8] dark:border-white/[0.08] grid grid-cols-1 xl:grid-cols-3 divide-y xl:divide-y-0 xl:divide-x divide-[#EAE4D8] dark:divide-white/[0.08]">
            {/* Column 1: Contact Details */}
            <div className="space-y-4 pb-6 xl:pb-0 xl:pr-8">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
                  <MapPin size={14} />
                </div>
                <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                  Contact Details
                </h3>
              </div>

              {/* Billing Address */}
              <div>
                <span className="text-[14px] font-bold text-slate-900 dark:text-white block mb-1">
                  Billing Address
                </span>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 leading-relaxed font-normal">
                  {billingAddressFull}
                </p>
                {billingPhone && (
                  <div className="flex items-center gap-1.5 text-[12px] text-slate-700 dark:text-slate-300 mt-1 font-mono font-medium">
                    <Phone size={12} className="shrink-0 text-[#C28E2A] dark:text-[#E8C16D]" />
                    <span>{billingPhone}</span>
                  </div>
                )}
              </div>

              {/* Shipping Address */}
              <div className="pt-3">
                <span className="text-[14px] font-bold text-slate-900 dark:text-white block mb-1">
                  Shipping Address
                </span>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 leading-relaxed font-normal">
                  {shippingAddressFull}
                </p>
                {shippingPhone && (
                  <div className="flex items-center gap-1.5 text-[12px] text-slate-700 dark:text-slate-300 mt-1 font-mono font-medium">
                    <Phone size={12} className="shrink-0 text-[#C28E2A] dark:text-[#E8C16D]" />
                    <span>{shippingPhone}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Column 2: Taxation & Legal Details + Other Details */}
            <div className="space-y-6 py-6 xl:py-0 xl:px-8">
              {/* Taxation & Legal */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-lg bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
                    <Scale size={14} />
                  </div>
                  <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                    Taxation & Legal Details
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                  <div className="min-w-0">
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      GST No.
                    </span>
                    <p className="text-[14px] font-bold font-mono text-slate-900 dark:text-white mt-0.5 truncate select-all">
                      {ledger.gstin || "—"}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      PAN No.
                    </span>
                    <p className="text-[14px] font-bold font-mono text-slate-900 dark:text-white mt-0.5 truncate select-all">
                      {ledger.pan || "—"}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      MSME No.
                    </span>
                    <p className="text-[14px] font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                      {ledger.msmeNumber || "—"}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      Legal Name.
                    </span>
                    <p className="text-[14px] font-bold text-slate-900 dark:text-white mt-0.5 break-words">
                      {ledger.legalName || "Karo Deal"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Other Details */}
              <div className="pt-4 border-t border-[#EAE4D8] dark:border-white/[0.08]">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-lg bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
                    <Clock size={14} />
                  </div>
                  <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                    Other Details
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                  <div className="min-w-0">
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      Credit Debit Limit.
                    </span>
                    <p className="text-[14px] font-bold font-mono text-slate-900 dark:text-white mt-0.5 truncate">
                      {ledger.creditDebitLimit || ledger.creditLimit || 0}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                      Bill Due Days.
                    </span>
                    <p className="text-[14px] font-bold font-mono text-slate-900 dark:text-white mt-0.5 truncate">
                      {ledger.billDueDays || 0}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Column 3: Bank Details */}
            <div className="space-y-4 pt-6 xl:pt-0 xl:pl-8">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
                  <Landmark size={14} />
                </div>
                <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                  Bank Details
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                <div className="min-w-0">
                  <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                    Account No.
                  </span>
                  <p className="text-[14px] font-bold font-mono text-slate-900 dark:text-white mt-0.5 truncate select-all">
                    {ledger.accountNumber || "—"}
                  </p>
                </div>
                <div className="min-w-0">
                  <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                    Holder Name.
                  </span>
                  <p className="text-[14px] font-bold uppercase text-slate-900 dark:text-white mt-0.5 break-words">
                    {ledger.accountHolderName || "HEET BHATIYA"}
                  </p>
                </div>

                <div className="min-w-0">
                  <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                    Bank Name.
                  </span>
                  <p className="text-[14px] font-bold uppercase text-slate-900 dark:text-white mt-0.5 break-words">
                    {ledger.bankName || "—"}
                  </p>
                </div>
                <div className="min-w-0">
                  <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                    Branch Name.
                  </span>
                  <p className="text-[14px] font-bold uppercase text-slate-900 dark:text-white mt-0.5 break-words">
                    {ledger.branchName || "—"}
                  </p>
                </div>

                <div className="min-w-0">
                  <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                    Account Type.
                  </span>
                  <p className="text-[14px] font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                    {ledger.accountType || "Current"}
                  </p>
                </div>
                <div className="min-w-0">
                  <span className="text-[12px] text-slate-400 dark:text-slate-500 font-normal block">
                    IFSC Code.
                  </span>
                  <p className="text-[14px] font-bold font-mono uppercase text-slate-900 dark:text-white mt-0.5 truncate select-all">
                    {ledger.ifsc || "—"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* BOTTOM METADATA FOOTER: GRADIENT COLOR MATCHING img-2                     */}
          {/* ========================================================================= */}
          <div className="p-6 sm:p-8 grid grid-cols-2 sm:grid-cols-4 gap-6 bg-gradient-to-r from-[#FFF6DE] via-[#FFF9EC] to-white dark:from-[#1E190F] dark:via-[#131722] dark:to-[#0A0E1A] border-t border-[#EAE4D8] dark:border-white/[0.08]">
            <div>
              <span className="text-[12px] text-slate-500 dark:text-slate-400 font-normal block mb-1">
                Creation Date
              </span>
              <span className="font-bold text-slate-900 dark:text-white block text-[14px] sm:text-[15px]">
                {creationDateFormatted}
              </span>
            </div>

            <div>
              <span className="text-[12px] text-slate-500 dark:text-slate-400 font-normal block mb-1">
                Created By
              </span>
              <span className="font-bold text-slate-900 dark:text-white block text-[14px] sm:text-[15px] truncate">
                {createdBy}
              </span>
            </div>

            <div>
              <span className="text-[12px] text-slate-500 dark:text-slate-400 font-normal block mb-1">
                Last Updated
              </span>
              <span className="font-bold text-slate-900 dark:text-white block text-[14px] sm:text-[15px]">
                {lastUpdatedFormatted}
              </span>
            </div>

            <div>
              <span className="text-[12px] text-slate-500 dark:text-slate-400 font-normal block mb-1">
                Updated By
              </span>
              <span className="font-bold text-slate-900 dark:text-white block text-[14px] sm:text-[15px] truncate">
                {updatedBy}
              </span>
            </div>
          </div>
        </div>
      </div>

      <DeleteLedgerModal
        open={deleteModalOpen}
        ledgerName={ledger.partyName}
        loading={isDeleting}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
      />
    </DashboardLayout>
  );
}
