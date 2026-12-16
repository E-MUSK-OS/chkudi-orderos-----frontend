"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Printer, Share2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import { downloadDocumentPdf } from "@/lib/downloadDocumentPdf";
import {
  repairingRemunerationService,
  type RepairingRemunerationRecord,
} from "./services/repairingRemuneration.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const str = String(val);
  const ymd = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

function fmtMoney(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ViewRepairingRemunerationPage({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<RepairingRemunerationRecord | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () => router.push("/dashboard/production/repairing/remuneration");

  useEffect(() => {
    let active = true;
    repairingRemunerationService
      .getAll()
      .then((res) => {
        if (!active) return;
        setRecord((res.records || []).find((r) => r.id === id) || null);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Repairing Remuneration.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    companyService
      .getCompanies({ pageSize: 20 })
      .then((res) => {
        if (!active || !res?.data?.length) return;
        const companies = res.data;
        const preferred =
          companies.find((c) => c.isDefault && c.status === "ACTIVE") ||
          companies.find((c) => c.isDefault) ||
          companies.find((c) => c.status === "ACTIVE") ||
          companies[0];
        setCompany(preferred || null);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [id]);

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    printHtmlInIframe(
      printAreaRef.current.outerHTML,
      record?.remunerationNo || "Repairing Remuneration"
    );
  };

  const handleDownload = () => {
    if (!record) return;
    try {
      downloadDocumentPdf({
        fileName: `${record.remunerationNo.replace(/\//g, "-")}.pdf`,
        documentTitle: "REMUNERATION [ REPAIRING ]",
        docNo: record.remunerationNo,
        docDate: record.remunerationDate,
        company,
        partySectionTitle: "Remuneration Period",
        partyName: `${fmtDate(record.periodFrom)} to ${fmtDate(record.periodTo)}`,
        metaRows: [
          { label: "Prepared By", value: record.preparedBy || "-" },
          { label: "Total Return Qty", value: String(record.totalReturnQty || 0) },
          { label: "Total Penalty", value: `Rs. ${fmtMoney(record.totalPenalty)}` },
        ],
        items: (record.entries || []).map((entry, idx) => ({
          srNo: idx + 1,
          name: entry.partyName || "-",
          subText: `Short: ${entry.shortQty || 0} | Penalty: Rs. ${fmtMoney(entry.penaltyAmount)}`,
          qty: Number(entry.returnQty || 0),
          rate: Number(entry.penaltyAmount || 0),
          total: Number(entry.amount || 0),
        })),
        totals: [
          { label: "Total Penalty", value: Number(record.totalPenalty || 0) },
          { label: "Total Amount", value: Number(record.totalAmount || 0), bold: true },
        ],
      });
    } catch {
      toast.error("Failed to download PDF.");
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: record?.remunerationNo || "Remuneration",
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Link copied to clipboard.");
      }
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <DashboardLayout title="Remuneration [ Repairing ]">
      <div className="space-y-4 pb-10">
        {/* Action Bar */}
        <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-semibold text-slate-800 dark:text-white hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>

          {record && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold shadow-sm transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={handleDownload}
                title="Download PDF"
                className="w-9 h-9 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] flex items-center justify-center transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                title="Share"
                className="w-9 h-9 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] flex items-center justify-center transition cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goBack}
                title="Close"
                className="w-9 h-9 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Printable Document Sheet */}
        {loading ? (
          <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] py-20 text-center text-xs text-slate-500">
            Loading remuneration sheet...
          </div>
        ) : !record ? (
          <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] py-20 text-center text-xs text-slate-500">
            Remuneration record not found.
          </div>
        ) : (
          <div className="flex justify-center">
            <div
              ref={printAreaRef}
              className="w-full max-w-[820px] rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-lg p-6 sm:p-8 space-y-6"
            >
              {/* Title */}
              <div className="text-center border-b border-slate-200 pb-3">
                <h1 className="text-base sm:text-lg font-extrabold tracking-wide text-slate-900 uppercase">
                  REMUNERATION [ REPAIRING ]
                </h1>
              </div>

              {/* Company & Meta */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="text-base font-extrabold text-slate-900 uppercase">
                    {company?.companyName || "COMPANY NAME"}
                  </div>
                  <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                    {company?.addressLine1 && <div>{company.addressLine1}</div>}
                    {(company?.city || company?.state || company?.pincode) && (
                      <div>
                        {[company?.city, company?.state, company?.pincode]
                          .filter(Boolean)
                          .join(", ")}
                      </div>
                    )}
                    {company?.gstNumber && (
                      <div className="font-semibold text-slate-800">
                        GSTN. {company.gstNumber}
                      </div>
                    )}
                    {company?.phone && (
                      <div className="font-semibold text-slate-800">
                        Contact. {company.phone}
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-xs sm:text-right space-y-1 text-slate-700">
                  <div>
                    <span className="font-semibold">Date. </span>
                    {fmtDate(record.remunerationDate)}
                  </div>
                  <div>
                    <span className="font-semibold">No. </span>
                    {record.remunerationNo}
                  </div>
                  <div>
                    <span className="font-semibold">Period. </span>
                    {fmtDate(record.periodFrom)} to {fmtDate(record.periodTo)}
                  </div>
                </div>
              </div>

              {/* Party Breakdown Table */}
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                  Party Remuneration Details
                </h2>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800">
                      <th className="border border-slate-300 px-3 py-2 text-left w-12">
                        Sr.
                      </th>
                      <th className="border border-slate-300 px-3 py-2 text-left">
                        Party Name.
                      </th>
                      <th className="border border-slate-300 px-3 py-2 text-right">
                        Return Qty.
                      </th>
                      <th className="border border-slate-300 px-3 py-2 text-right">
                        Short Qty.
                      </th>
                      <th className="border border-slate-300 px-3 py-2 text-right">
                        Penalty.
                      </th>
                      <th className="border border-slate-300 px-3 py-2 text-right">
                        Amount.
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(record.entries || []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="border border-slate-300 px-3 py-8 text-center text-slate-500"
                        >
                          No repairing returns found in this period.
                        </td>
                      </tr>
                    ) : (
                      record.entries.map((entry, idx) => (
                        <tr key={`${entry.partyName}-${idx}`}>
                          <td className="border border-slate-300 px-3 py-2">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 font-semibold">
                            {entry.partyName}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 text-right">
                            {entry.returnQty}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 text-right">
                            {entry.shortQty}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 text-right">
                            ₹ {fmtMoney(entry.penaltyAmount)}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 text-right font-semibold">
                            ₹ {fmtMoney(entry.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                    <tr className="bg-slate-50 font-bold">
                      <td
                        colSpan={2}
                        className="border border-slate-300 px-3 py-2 text-right"
                      >
                        Total
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right">
                        {record.totalReturnQty}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right">
                        {(record.entries || []).reduce(
                          (s, e) => s + Number(e.shortQty || 0),
                          0
                        )}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right">
                        ₹ {fmtMoney(record.totalPenalty)}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right">
                        ₹ {fmtMoney(record.totalAmount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Signatures */}
              <div className="pt-8 border-t border-slate-200 flex items-end justify-between text-xs">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                    Prepared By
                  </div>
                  <div className="font-bold text-slate-900 mt-1">
                    {record.preparedBy || "—"}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] italic text-slate-400 border-b border-slate-300 pb-1 px-6 mb-1">
                    signature
                  </div>
                  <div className="font-bold text-slate-900">
                    For {company?.companyName || "COMPANY"}
                  </div>
                  <div className="text-[10px] uppercase text-slate-500">
                    Authorized Signatory
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
