"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Loader2,
  Package,
  Printer,
  Share2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { downloadMinPdf } from "./utils/downloadMinPdf";
import { MaterialIssueNote, MinTakaEntry } from "./types/min.types";
import { minService } from "./services/min.service";

const BASE_ROUTE = "/dashboard/inventory/material/min";

interface MinViewPageProps {
  minId: string;
}

function formatDate(dateStr?: string | null) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

export default function MinViewPage({ minId }: MinViewPageProps) {
  const router = useRouter();
  const [note, setNote] = useState<MaterialIssueNote | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"issue" | "next-process">("issue");
  const [bundleSize, setBundleSize] = useState<number>(100);

  const handleClose = () => {
    router.push(BASE_ROUTE);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([
      minService.getMinById(minId),
      companyService.getCompanies({ pageSize: 20 }),
    ])
      .then(([noteRes, compRes]) => {
        if (!active) return;
        if (noteRes.status === "fulfilled" && noteRes.value) {
          setNote(noteRes.value);
        } else {
          toast.error("Failed to load Material Issue Note");
          router.push(BASE_ROUTE);
          return;
        }

        if (compRes.status === "fulfilled" && compRes.value?.data?.length) {
          const companies = compRes.value.data;
          const preferred =
            companies.find((c) => c.isDefault && c.status === "ACTIVE") ||
            companies.find((c) => c.isDefault) ||
            companies.find((c) => c.status === "ACTIVE") ||
            companies[0];
          setCompany(preferred || null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [minId, router]);

  const handleDownloadPdf = () => {
    if (!note) return;
    downloadMinPdf(note, company, { mode: viewMode, bundleSize });
    toast.success("MIN PDF downloaded.");
  };

  const handleShare = async () => {
    if (!note) return;
    const url = window.location.href;
    const text = `Material Issue Note ${note.minNo}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: text, text, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("MIN link copied to clipboard!");
      }
    } catch {
      // ignore
    }
  };

  const cellBorder =
    "border border-slate-300 dark:border-white/[0.14] print:border-slate-400";
  const thBg =
    "bg-slate-100 dark:bg-[#131B2E] text-[#0A0E1A] dark:text-[#E8C16D] print:bg-slate-100 print:text-black";

  const lots = Array.isArray(note?.lotDetails) ? note.lotDetails : [];
  const primaryLot = lots[0] || null;
  const items = Array.isArray(note?.items) ? note.items : [];

  const companyName = company?.companyName || "ORDEROS ENTERPRISE";
  const companyAddress = [
    company?.addressLine1,
    company?.city,
    company?.state,
    company?.pincode,
  ]
    .filter(Boolean)
    .join(", ");
  const companyGst = company?.gstNumber || "-";
  const companyContact = [(company as any)?.contactPerson, company?.phone]
    .filter(Boolean)
    .join(" | No. ");

  return (
    <DashboardLayout title={note ? `MIN - ${note.minNo}` : "Material Issue Note"}>
      <div className="w-full space-y-3 sm:space-y-4 print:max-w-full print:m-0">
        {/* Top Action Toolbar */}
        <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-wrap items-center justify-between gap-2.5 print:hidden">
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F5E6BE] dark:hover:bg-[#131B2E] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!note}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-bold bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!note}
              title="Download PDF"
              className="h-9 w-9 rounded-xl bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] text-[#0A0E1A] dark:text-white border border-[#E7E0D2] dark:border-white/[0.12] flex items-center justify-center shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            </button>

            <button
              type="button"
              onClick={handleShare}
              disabled={!note}
              title="Share"
              className="h-9 w-9 rounded-xl bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] text-[#0A0E1A] dark:text-white border border-[#E7E0D2] dark:border-white/[0.12] flex items-center justify-center shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            </button>

            <button
              type="button"
              onClick={handleClose}
              title="Close (Esc)"
              className="h-9 w-9 rounded-xl bg-white dark:bg-[#080B11] hover:bg-rose-50 dark:hover:bg-rose-500/10 text-[#0A0E1A] dark:text-white hover:text-rose-600 dark:hover:text-rose-400 border border-[#E7E0D2] dark:border-white/[0.12] flex items-center justify-center shadow-2xs transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sheet Area */}
        <div className="print:p-0">
        {/* Top Mode Toggle & Bundle Size Bar above Sheet */}
        {!loading && note && (
          <div className="mx-auto max-w-[794px] mb-3 flex flex-wrap items-center justify-end gap-2.5 print:hidden">
            {viewMode === "next-process" ? (
              <>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Bundle Size.
                  </label>
                  <input aria-label="Bundle Size."
                    type="number"
                    min={1}
                    max={500}
                    value={bundleSize}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(500, Number(e.target.value) || 1));
                      setBundleSize(val);
                    }}
                    className="w-20 h-9 px-3 text-center font-mono text-xs font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.15] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode("issue")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-bold text-white shadow-sm cursor-pointer transition-colors"
                >
                  Print For Material Issue
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setViewMode("next-process")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 text-xs font-bold text-white shadow-sm cursor-pointer transition-colors"
              >
                Print For Next Process
              </button>
            )}
          </div>
        )}

        <div className="flex justify-center items-start">
          {loading ? (
            <div className="w-full max-w-[794px] min-h-[360px] bg-white dark:bg-[#0F1626] rounded-md shadow-2xl flex items-center justify-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-[#B88728] dark:text-[#F5C451]" />
              <span>Loading Material Issue Note...</span>
            </div>
          ) : !note ? (
            <div className="w-full max-w-[794px] min-h-[360px] bg-white dark:bg-[#0F1626] rounded-md shadow-2xl flex flex-col items-center justify-center gap-3 p-8 text-center">
              <p className="text-sm font-semibold">Material Issue Note not found.</p>
              <button
                type="button"
                onClick={() => router.push(BASE_ROUTE)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#E8C16D] text-[#0A0E1A] cursor-pointer"
              >
                Back to MIN List
              </button>
            </div>
          ) : viewMode === "next-process" ? (
            /* Next Process: RETURN DETAIL Sheet (Image 2) */
            <div className="w-full max-w-[794px] bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.1] rounded-md shadow-2xl p-6 sm:p-8 space-y-5 print:shadow-none print:border-0 print:rounded-none print:bg-white print:text-black print:p-2">
              <div className="text-center border-b border-slate-200 dark:border-white/[0.1] pb-2.5">
                <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-[#0A0E1A] dark:text-[#F5C451] print:text-black">
                  {(note.department || "CUTTING").toUpperCase()} RETURN DETAIL
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row justify-between gap-4 text-xs">
                <div className="flex items-start gap-3">
                  <div className="h-12 w-12 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FEFAEE] dark:bg-[#080B11] flex items-center justify-center shrink-0 overflow-hidden">
                    {company?.logoUrl ? (
                      <img
                        src={company.logoUrl}
                        alt={companyName}
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      <Package className="w-5 h-5 text-[#B88728] dark:text-[#F5C451]" />
                    )}
                  </div>
                  <div>
                    <div className="text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white print:text-black">
                      {companyName}
                    </div>
                    {companyContact && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 print:text-slate-700">
                        Contact. {companyContact}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-left sm:text-right font-semibold text-[#6A4D1D] dark:text-[#E8C16D] print:text-black">
                  {note.party?.partyName || note.partyName || "-"}
                </div>
              </div>

              {/* Lot & Size Table */}
              <div className="rounded-xl border border-slate-300 dark:border-white/[0.12] p-3 space-y-3 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  <div className="md:col-span-2 flex items-center justify-center">
                    <div className="h-16 w-16 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] flex flex-col items-center justify-center text-center p-1.5">
                      <Package className="w-6 h-6 text-[#B88728] dark:text-[#F5C451]" />
                    </div>
                  </div>
                  <div className="md:col-span-5 divide-y divide-slate-200 dark:divide-white/[0.08]">
                    <div className="py-1 flex justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">SKU.</span>
                      <span className="font-bold font-mono">
                        {primaryLot?.productSku || primaryLot?.masterSku || "-"}
                      </span>
                    </div>
                    <div className="py-1 flex justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">LOT NO.</span>
                      <span className="font-bold font-mono">
                        {lots.length > 0 ? lots.map((l) => l.lotNo).join(", ") : "-"}
                      </span>
                    </div>
                  </div>
                  <div className="md:col-span-5 divide-y divide-slate-200 dark:divide-white/[0.08]">
                    <div className="py-1 flex justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">REMARKS.</span>
                      <span className="font-medium">{note.remarks || "N/A"}</span>
                    </div>
                    <div className="py-1 flex justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">ISSUE DATE.</span>
                      <span className="font-semibold">{formatDate(note.issueDate)}</span>
                    </div>
                  </div>
                </div>

                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className={thBg}>
                      <th className={`${cellBorder} px-2 py-1 text-center`}>Size</th>
                      {lots.length > 0 ? (
                        lots.map((l, idx) => (
                          <th key={`${l.lotNo}-${idx}`} className={`${cellBorder} px-2 py-1 text-center`}>
                            {l.lotNo}
                          </th>
                        ))
                      ) : (
                        <th className={`${cellBorder} px-2 py-1 text-center`}>All</th>
                      )}
                      <th className={`${cellBorder} px-2 py-1 text-center`}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className={`${cellBorder} px-2 py-1 font-bold text-center`}>Qty</td>
                      {lots.length > 0 ? (
                        lots.map((l, idx) => (
                          <td key={`${l.lotNo}-${idx}`} className={`${cellBorder} px-2 py-1 text-center font-mono`}>
                            {l.quantity || 0}
                          </td>
                        ))
                      ) : (
                        <td className={`${cellBorder} px-2 py-1 text-center font-mono`}>
                          {items.reduce((s, it) => s + (Number(it.orderQty) || 0), 0)}
                        </td>
                      )}
                      <td className={`${cellBorder} px-2 py-1 text-center font-mono font-bold`}>
                        {lots.length > 0
                          ? lots.reduce((s, l) => s + (Number(l.quantity) || 0), 0)
                          : items.reduce((s, it) => s + (Number(it.orderQty) || 0), 0)}
                      </td>
                    </tr>
                    <tr>
                      <td className={`${cellBorder} px-2 py-1 font-bold text-center`}>Pcs</td>
                      {lots.length > 0 ? (
                        lots.map((_, idx) => <td key={idx} className={`${cellBorder} px-2 py-2`} />)
                      ) : (
                        <td className={`${cellBorder} px-2 py-2`} />
                      )}
                      <td className={`${cellBorder} px-2 py-2`} />
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Bundle Details Grid (100 bundles per page) */}
              {(() => {
                const BUNDLES_PER_PAGE = 100;
                const totalBundlePages = Math.max(1, Math.ceil(bundleSize / BUNDLES_PER_PAGE));
                return Array.from({ length: totalBundlePages }).map((_, pageIdx) => {
                  const startEntry = pageIdx * BUNDLES_PER_PAGE + 1;
                  const endEntry = Math.min(bundleSize, (pageIdx + 1) * BUNDLES_PER_PAGE);
                  const countOnPage = endEntry - startEntry + 1;
                  const rowsPerCol = Math.ceil(countOnPage / 4);

                  return (
                    <div
                      key={pageIdx}
                      className={`space-y-1.5 ${
                        pageIdx > 0 ? "pt-4 border-t border-dashed border-slate-300 dark:border-white/[0.15] print:break-before-page print:border-0 print:pt-0" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>
                          Bundle Details
                          {totalBundlePages > 1
                            ? ` (Page ${pageIdx + 1} of ${totalBundlePages})`
                            : ""}
                        </span>
                        <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                          Entries {startEntry}–{endEntry}
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-[11px]">
                          <thead>
                            <tr className={thBg}>
                              <th className={`${cellBorder} px-1.5 py-1 text-center w-8`}>Sr.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center`}>Bun. No.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center`}>PCS.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center w-8`}>Sr.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center`}>Bun. No.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center`}>PCS.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center w-8`}>Sr.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center`}>Bun. No.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center`}>PCS.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center w-8`}>Sr.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center`}>Bun. No.</th>
                              <th className={`${cellBorder} px-1.5 py-1 text-center`}>PCS.</th>
                            </tr>
                          </thead>
                          <tbody>
                            {Array.from({ length: rowsPerCol }).map((_, rIdx) => (
                              <tr key={rIdx}>
                                {[0, 1, 2, 3].map((colIdx) => {
                                  const sr = startEntry + colIdx * rowsPerCol + rIdx;
                                  return (
                                    <React.Fragment key={colIdx}>
                                      <td className={`${cellBorder} px-1.5 py-1 text-center font-mono`}>
                                        {sr <= endEntry ? sr : ""}
                                      </td>
                                      <td className={`${cellBorder} px-1.5 py-1`} />
                                      <td className={`${cellBorder} px-1.5 py-1`} />
                                    </React.Fragment>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                });
              })()}

              {/* Signatures Footer */}
              <div className="pt-6 mt-4 border-t border-slate-200 dark:border-white/[0.1] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    CHECKED BY
                  </div>
                  <div className="mt-1 font-bold">{note.checkedBy || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    PREPARED BY
                  </div>
                  <div className="mt-1 font-bold">{note.preparedBy || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    ISSUED BY
                  </div>
                  <div className="mt-1 font-bold">{note.issuedBy || "-"}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    SIGNATURE
                  </div>
                  <div className="mt-1 font-bold">For {companyName}</div>
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-white/[0.1] pt-3 text-center text-[10.5px] text-slate-600 dark:text-slate-400 print:text-slate-600">
                <div>
                  Thank you for your business! For any inquiries, please contact us at 8200705348 or
                  netuorderos@gmail.com. Visit our website:
                </div>
                <div>netuorderos.io</div>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[794px] bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.1] rounded-md shadow-2xl p-6 sm:p-8 space-y-5 print:shadow-none print:border-0 print:rounded-none print:bg-white print:text-black print:p-2">
              {/* Sheet Title */}
              <div className="text-center border-b border-slate-200 dark:border-white/[0.1] pb-2.5">
                <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-[#0A0E1A] dark:text-[#F5C451] print:text-black">
                  {(note.department || "MATERIAL").toUpperCase()} ( MATERIAL ISSUE NOTE )
                </h2>
              </div>

              {/* Company & MIN Header */}
              <div className="flex flex-col sm:flex-row justify-between gap-4 text-xs">
                <div className="flex items-start gap-3">
                  <div className="h-14 w-14 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FEFAEE] dark:bg-[#080B11] flex items-center justify-center shrink-0 overflow-hidden">
                    {company?.logoUrl ? (
                      <img
                        src={company.logoUrl}
                        alt={companyName}
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      <Package className="w-6 h-6 text-[#B88728] dark:text-[#F5C451]" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white print:text-black">
                      {companyName}
                    </div>
                    {companyAddress && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 max-w-md print:text-slate-700">
                        {companyAddress}
                      </div>
                    )}
                    <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-slate-200 print:text-black">
                      GSTN. {companyGst}
                    </div>
                    {companyContact && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 print:text-slate-700">
                        Contact. {companyContact}
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-left sm:text-right space-y-0.5 font-medium text-xs shrink-0">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Date. </span>
                    <span className="font-bold">{formatDate(note.issueDate)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">No. </span>
                    <span className="font-bold font-mono">{note.minNo}</span>
                  </div>
                  <div className="font-bold">{note.department || "-"}</div>
                  <div className="font-semibold text-[#6A4D1D] dark:text-[#E8C16D] print:text-black">
                    {note.party?.partyName || note.partyName || "-"}
                  </div>
                </div>
              </div>

              {/* Lot / Product Summary Card */}
              <div className="rounded-xl border border-slate-300 dark:border-white/[0.12] p-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center text-xs">
                <div className="md:col-span-2 flex items-center justify-center">
                  <div className="h-24 w-24 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] flex flex-col items-center justify-center text-center p-2">
                    <Package className="w-7 h-7 text-[#B88728] dark:text-[#F5C451] mb-1" />
                    <span className="text-[10px] font-bold truncate w-full">
                      {primaryLot?.productSku || note.refNo || "MIN"}
                    </span>
                  </div>
                </div>

                <div className="md:col-span-6 divide-y divide-slate-200 dark:divide-white/[0.08]">
                  <div className="py-1 flex justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">SKU.</span>
                    <span className="font-bold font-mono">
                      {primaryLot?.productSku || primaryLot?.masterSku || "-"}
                    </span>
                  </div>
                  <div className="py-1 flex justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">LOT NO.</span>
                    <span className="font-bold font-mono">
                      {lots.length > 0 ? lots.map((l) => l.lotNo).join(", ") : "-"}
                    </span>
                  </div>
                  <div className="py-1 flex justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">REF NO.</span>
                    <span className="font-semibold font-mono">{note.refNo || "-"}</span>
                  </div>
                  <div className="py-1 flex justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">ISSUE DATE.</span>
                    <span className="font-semibold">{formatDate(note.issueDate)}</span>
                  </div>
                  <div className="py-1 flex justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">REMARKS.</span>
                    <span className="font-medium">{note.remarks || "N/A"}</span>
                  </div>
                </div>

                <div className="md:col-span-4">
                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      <tr className={thBg}>
                        <th className={`${cellBorder} px-2 py-1 text-left`}>Size.</th>
                        <th className={`${cellBorder} px-2 py-1 text-right`}>Order Qty.</th>
                        <th className={`${cellBorder} px-2 py-1 text-right`}>Cut Pcs.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lots.length > 0 ? (
                        lots.map((l, idx) => (
                          <tr key={`${l.lotNo}-${idx}`}>
                            <td className={`${cellBorder} px-2 py-1 font-semibold`}>
                              {l.lotNo}
                            </td>
                            <td className={`${cellBorder} px-2 py-1 text-right font-mono`}>
                              {l.quantity || 0}
                            </td>
                            <td className={`${cellBorder} px-2 py-1 text-right`} />
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className={`${cellBorder} px-2 py-1`}>All</td>
                          <td className={`${cellBorder} px-2 py-1 text-right font-mono`}>
                            {items.reduce((s, it) => s + (Number(it.orderQty) || 0), 0)}
                          </td>
                          <td className={`${cellBorder} px-2 py-1 text-right`} />
                        </tr>
                      )}
                      <tr className="font-bold bg-slate-50 dark:bg-white/[0.03]">
                        <td className={`${cellBorder} px-2 py-1`}>Total</td>
                        <td className={`${cellBorder} px-2 py-1 text-right font-mono`}>
                          {lots.length > 0
                            ? lots.reduce((s, l) => s + (Number(l.quantity) || 0), 0)
                            : items.reduce((s, it) => s + (Number(it.orderQty) || 0), 0)}
                        </td>
                        <td className={`${cellBorder} px-2 py-1 text-right`} />
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Material Items Sections */}
              {items.map((item, idx) => {
                const takas: MinTakaEntry[] = Array.isArray(item.takaDetails)
                  ? item.takaDetails
                  : [];
                const mid = Math.ceil(takas.length / 2);
                const leftTakas = takas.slice(0, mid);
                const rightTakas = takas.slice(mid);
                const maxRows = Math.max(1, leftTakas.length, rightTakas.length);

                return (
                  <div
                    key={item.id || idx}
                    className="space-y-3 pt-3 border-t border-slate-200 dark:border-white/[0.08]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
                      <div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          MATERIAL SKU.{" "}
                        </span>
                        <span className="font-bold text-[#0A0E1A] dark:text-white print:text-black">
                          {item.materialName || item.sku}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          ORDER QTY.{" "}
                        </span>
                        <span className="font-bold font-mono">
                          {Number(item.orderQty || 0).toFixed(2)} {item.unit || "Kg"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          ISSUE QTY.{" "}
                        </span>
                        <span className="font-bold font-mono text-[#B88728] dark:text-[#F5C451] print:text-black">
                          {Number(item.issueQty || 0).toFixed(2)} {item.unit || "Kg"}
                        </span>
                      </div>
                    </div>

                    {/* Taka Details Table */}
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold">Taka Details</div>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-[11px]">
                          <thead>
                            <tr className={thBg}>
                              <th className={`${cellBorder} px-2 py-1 text-center`}>Sr.</th>
                              <th className={`${cellBorder} px-2 py-1`}>Taka No</th>
                              <th className={`${cellBorder} px-2 py-1 text-right`}>
                                Qty ({item.unit || "Kg"})
                              </th>
                              <th className={`${cellBorder} px-2 py-1`}>Palla</th>
                              <th className={`${cellBorder} px-2 py-1`}>Bal</th>
                              <th className={`${cellBorder} px-2 py-1`}>Remark</th>
                              <th className={`${cellBorder} px-2 py-1 text-center`}>Sr.</th>
                              <th className={`${cellBorder} px-2 py-1`}>Taka No</th>
                              <th className={`${cellBorder} px-2 py-1 text-right`}>
                                Qty ({item.unit || "Kg"})
                              </th>
                              <th className={`${cellBorder} px-2 py-1`}>Palla</th>
                              <th className={`${cellBorder} px-2 py-1`}>Bal</th>
                              <th className={`${cellBorder} px-2 py-1`}>Remark</th>
                            </tr>
                          </thead>
                          <tbody>
                            {takas.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={12}
                                  className={`${cellBorder} px-2 py-3 text-center text-slate-400`}
                                >
                                  No taka entries recorded
                                </td>
                              </tr>
                            ) : (
                              Array.from({ length: maxRows }).map((_, rIdx) => {
                                const l = leftTakas[rIdx];
                                const r = rightTakas[rIdx];
                                return (
                                  <tr key={rIdx}>
                                    <td className={`${cellBorder} px-2 py-1 text-center font-mono`}>
                                      {l ? rIdx + 1 : ""}
                                    </td>
                                    <td className={`${cellBorder} px-2 py-1 font-semibold`}>
                                      {l ? l.takaNo : ""}
                                    </td>
                                    <td className={`${cellBorder} px-2 py-1 text-right font-mono`}>
                                      {l ? Number(l.qty || 0).toFixed(2) : ""}
                                    </td>
                                    <td className={`${cellBorder} px-2 py-1`} />
                                    <td className={`${cellBorder} px-2 py-1`} />
                                    <td className={`${cellBorder} px-2 py-1`} />
                                    <td className={`${cellBorder} px-2 py-1 text-center font-mono`}>
                                      {r ? mid + rIdx + 1 : ""}
                                    </td>
                                    <td className={`${cellBorder} px-2 py-1 font-semibold`}>
                                      {r ? r.takaNo : ""}
                                    </td>
                                    <td className={`${cellBorder} px-2 py-1 text-right font-mono`}>
                                      {r ? Number(r.qty || 0).toFixed(2) : ""}
                                    </td>
                                    <td className={`${cellBorder} px-2 py-1`} />
                                    <td className={`${cellBorder} px-2 py-1`} />
                                    <td className={`${cellBorder} px-2 py-1`} />
                                  </tr>
                                );
                              })
                            )}
                            <tr className="font-bold bg-slate-50 dark:bg-white/[0.03]">
                              <td colSpan={2} className={`${cellBorder} px-2 py-1 text-right`}>
                                Total
                              </td>
                              <td className={`${cellBorder} px-2 py-1 text-right font-mono`}>
                                {Number(item.issueQty || 0).toFixed(2)}
                              </td>
                              <td colSpan={9} className={`${cellBorder} px-2 py-1`} />
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Layer Details Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-[10px]">
                        <thead>
                          <tr className={thBg}>
                            <th colSpan={6} className={`${cellBorder} px-2 py-1 text-left`}>
                              Layer details
                            </th>
                            <th colSpan={3} className={`${cellBorder} px-2 py-1 text-center`}>
                              Layer
                            </th>
                            <th colSpan={3} className={`${cellBorder} px-2 py-1 text-center`}>
                              Cutting
                            </th>
                            <th colSpan={3} className={`${cellBorder} px-2 py-1 text-center`}>
                              Shorting
                            </th>
                          </tr>
                          <tr className={thBg}>
                            <th className={`${cellBorder} px-1.5 py-1 text-center`}>Sr.</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Length</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Width</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Weight</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Layers</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Pcs</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Name</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Start</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Finish</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Name</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Start</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Finish</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Name</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Start</th>
                            <th className={`${cellBorder} px-1.5 py-1`}>Finish</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[1, 2, 3].map((rowNo) => (
                            <tr key={rowNo}>
                              <td className={`${cellBorder} px-1.5 py-1.5 text-center font-mono`}>
                                {rowNo}
                              </td>
                              {Array.from({ length: 14 }).map((_, cIdx) => (
                                <td key={cIdx} className={`${cellBorder} px-1.5 py-1.5`} />
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}

              {/* Signatures Footer */}
              <div className="pt-6 mt-4 border-t border-slate-200 dark:border-white/[0.1] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    CHECKED BY
                  </div>
                  <div className="mt-1 font-bold">{note.checkedBy || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    PREPARED BY
                  </div>
                  <div className="mt-1 font-bold">{note.preparedBy || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    ISSUED BY
                  </div>
                  <div className="mt-1 font-bold">{note.issuedBy || "-"}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    SIGNATURE
                  </div>
                  <div className="mt-1 font-bold">For {companyName}</div>
                </div>
              </div>

              {/* Invoice-style Thank You Footer */}
              <div className="border-t border-slate-200 dark:border-white/[0.1] pt-3 text-center text-[10.5px] text-slate-600 dark:text-slate-400 print:text-slate-600">
                <div>
                  Thank you for your business! For any inquiries, please contact us at 8200705348 or
                  netuorderos@gmail.com. Visit our website:
                </div>
                <div>netuorderos.io</div>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </DashboardLayout>
  );
}
