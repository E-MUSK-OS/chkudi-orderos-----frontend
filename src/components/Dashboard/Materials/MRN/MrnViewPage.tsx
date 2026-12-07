"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Loader2, Package, Printer, Share2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { downloadMrnPdf } from "./utils/downloadMrnPdf";
import { MaterialReturnNote } from "./types/mrn.types";
import { mrnService } from "./services/mrn.service";

const BASE_ROUTE = "/dashboard/inventory/material/mrn";

interface MrnViewPageProps {
  mrnId: string;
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

export default function MrnViewPage({ mrnId }: MrnViewPageProps) {
  const router = useRouter();
  const [note, setNote] = useState<MaterialReturnNote | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);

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
      mrnService.getMrnById(mrnId),
      companyService.getCompanies({ pageSize: 20 }),
    ])
      .then(([noteRes, compRes]) => {
        if (!active) return;
        if (noteRes.status === "fulfilled" && noteRes.value) {
          setNote(noteRes.value);
        } else {
          toast.error("Failed to load Material Return Note");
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
  }, [mrnId, router]);

  const handleDownloadPdf = () => {
    if (!note) return;
    try {
      downloadMrnPdf(note, company);
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate PDF");
    }
  };

  const handleShare = async () => {
    if (!note) return;
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `MRN ${note.mrnNo}`, url });
      } catch {
        // cancelled
      }
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      toast.success("MRN link copied to clipboard");
    }
  };

  const companyName = company?.companyName || "ORDEROS ENTERPRISE";
  const companyAddress = [
    company?.addressLine1,
    company?.addressLine2,
    company?.city,
    company?.state,
    company?.pincode,
  ]
    .filter(Boolean)
    .join(", ");
  const companyGst = company?.gstNumber || "-";

  return (
    <DashboardLayout title={note ? `MRN - ${note.mrnNo}` : "Material Return Note"}>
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
        <div className="flex justify-center">
          {loading ? (
            <div className="w-full max-w-[794px] min-h-[360px] bg-white dark:bg-[#0F1626] rounded-md shadow-2xl flex items-center justify-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
              Loading Material Return Note...
            </div>
          ) : !note ? (
            <div className="w-full max-w-[794px] min-h-[360px] bg-white dark:bg-[#0F1626] rounded-md shadow-2xl flex flex-col items-center justify-center gap-3 p-8 text-center">
              <Package className="w-10 h-10 text-[#E8C16D]" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Material Return Note not found.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold cursor-pointer"
              >
                Back to MRN List
              </button>
            </div>
          ) : (
            <div className="w-full max-w-[794px] bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.1] rounded-md shadow-2xl p-6 sm:p-8 space-y-5 print:shadow-none print:border-0 print:rounded-none print:bg-white print:text-black print:p-2">
              <div className="text-center border-b border-[#E7E0D2] dark:border-white/[0.1] pb-3">
                <h1 className="text-sm sm:text-base font-black uppercase tracking-wider text-[#0A0E1A] dark:text-white print:text-black">
                  MATERIAL RETURN NOTE ( MRN )
                </h1>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E7E0D2] dark:border-white/[0.1] pb-4 text-xs">
                <div className="space-y-1">
                  <div className="text-sm font-black uppercase text-[#0A0E1A] dark:text-white print:text-black">
                    {companyName}
                  </div>
                  {companyAddress && (
                    <div className="text-slate-600 dark:text-slate-400 print:text-slate-700 max-w-md">
                      {companyAddress}
                    </div>
                  )}
                  <div className="font-semibold text-slate-700 dark:text-slate-300 print:text-slate-800">
                    GSTN: {companyGst}
                  </div>
                </div>

                <div className="sm:text-right space-y-1 font-medium">
                  <div>
                    <span className="text-slate-500">Date: </span>
                    <span className="font-mono font-bold">
                      {formatDate(note.returnDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">No: </span>
                    <span className="font-mono font-bold text-[#B88728] dark:text-[#E8C16D] print:text-black">
                      {note.mrnNo}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Department: </span>
                    <span className="font-bold">{note.department || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Party: </span>
                    <span className="font-bold">
                      {note.party?.partyName || note.partyName || "-"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs border border-slate-300 dark:border-white/[0.15]">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] print:bg-slate-100 print:text-black">
                      <th className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-center w-10">
                        Sr.
                      </th>
                      <th className="py-2 px-2 border border-slate-300 dark:border-white/[0.15]">
                        Material / Service
                      </th>
                      <th className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right">
                        Issued Qty
                      </th>
                      <th className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right">
                        Return Qty
                      </th>
                      <th className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right">
                        Rate
                      </th>
                      <th className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right">
                        Amount
                      </th>
                      <th className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right">
                        Width
                      </th>
                      <th className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right">
                        GSM
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(note.items || []).map((it, idx) => (
                      <tr key={it.id || idx}>
                        <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-center font-mono">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] font-semibold">
                          {it.materialName || it.sku}
                        </td>
                        <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right font-mono">
                          {(Number(it.issuedQty) || 0).toFixed(2)} {it.unit}
                        </td>
                        <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right font-mono font-bold">
                          {(Number(it.returnQty) || 0).toFixed(2)} {it.unit}
                        </td>
                        <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right font-mono">
                          {(Number(it.rate) || 0).toFixed(2)}
                        </td>
                        <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right font-mono font-bold">
                          ₹ {(Number(it.amount) || 0).toFixed(2)}
                        </td>
                        <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right font-mono">
                          {it.width || 0}
                        </td>
                        <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right font-mono">
                          {it.gsm || 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] font-bold">
                      <td
                        colSpan={3}
                        className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right"
                      >
                        Total
                      </td>
                      <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right font-mono">
                        {(Number(note.totalReturnQty) || 0).toFixed(2)}
                      </td>
                      <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15]" />
                      <td className="py-2 px-2 border border-slate-300 dark:border-white/[0.15] text-right font-mono">
                        ₹ {(Number(note.totalAmount) || 0).toFixed(2)}
                      </td>
                      <td
                        colSpan={2}
                        className="py-2 px-2 border border-slate-300 dark:border-white/[0.15]"
                      />
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="pt-8 grid grid-cols-3 gap-4 text-xs border-t border-[#E7E0D2] dark:border-white/[0.1]">
                <div>
                  <div className="text-[10px] uppercase text-slate-400 font-bold">
                    Checked By
                  </div>
                  <div className="font-bold mt-1">{note.checkedBy || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-400 font-bold">
                    Prepared By
                  </div>
                  <div className="font-bold mt-1">{note.preparedBy || "-"}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] italic text-slate-400">signature</div>
                  <div className="font-bold mt-1">For {companyName}</div>
                  <div className="text-[10px] uppercase text-slate-400">
                    Authorized Signatory
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </DashboardLayout>
  );
}
