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
  millProcessDebitNoteService,
  type MillProcessDebitNoteRecord,
} from "./services/millProcessDebitNote.service";

const COPY_OPTIONS = [
  "Original for Recipient",
  "Duplicate for Transporter",
  "Triplicate for Supplier",
] as const;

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
  return Number(n || 0).toFixed(2);
}

function fmtQtyPlain(n: number | undefined | null): string {
  const num = Number(n || 0);
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

function getInitials(name?: string | null): string {
  const words = String(name || "CO")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] || "CO").slice(0, 2).toUpperCase();
}

export default function ViewMillProcessDebitNotePage({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<MillProcessDebitNoteRecord | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [copyType, setCopyType] = useState<string>("");
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () =>
    router.push("/dashboard/production/out-side/mill-process/debit-note");

  useEffect(() => {
    let active = true;
    millProcessDebitNoteService
      .getAll()
      .then((res) => {
        if (!active) return;
        setRecord((res.records || []).find((r) => r.id === id) || null);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Mill Process Debit Note.");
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
    const clone = printAreaRef.current.cloneNode(true) as HTMLElement;
    clone.classList.remove("rounded-2xl", "shadow-xl", "border", "border-slate-200");
    clone.style.border = "none";
    clone.style.boxShadow = "none";
    clone.style.borderRadius = "0";
    printHtmlInIframe(
      clone.outerHTML,
      record?.dnNo || "Debit Note [ Mill Process ]"
    );
  };

  const handleDownload = () => {
    if (!record) return;
    try {
      downloadDocumentPdf({
        fileName: `${record.dnNo.replace(/\//g, "-")}.pdf`,
        documentTitle: "DEBIT NOTE [ MILL PROCESS ]",
        docNo: record.dnNo,
        docDate: record.dnDate,
        company,
        partySectionTitle: "Party Detail",
        partyName: record.partyName || "-",
        partyAddress: record.partyAddress || "",
        partyGstin: record.partyGst || "",
        partyPhone: record.partyMobile || "",
        metaRows: [
          { label: "Invoice No.", value: record.invoiceNo || "-" },
          { label: "Party Bill No.", value: record.partyBillNo || "-" },
          { label: "Prepared By", value: record.preparedBy || "-" },
        ],
        items: (record.items || []).map((it, idx) => ({
          srNo: idx + 1,
          name: it.designMaterial || "-",
          subText: `${it.processName || "Mill Process"} | ${it.mprNo || "-"}`,
          qty: Number(it.dnQty || 0),
          rate: Number(it.dnRate || 0),
          total: Number(it.dnAmount || 0),
        })),
        totals: [
          { label: "Gross Amount", value: Number(record.grossAmount || 0) },
          { label: "Add / Less", value: Number(record.addLessAmount || 0) },
          { label: "Round Off", value: Number(record.roundOffValue || 0) },
          { label: "Total", value: Number(record.netAmount || 0), bold: true },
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
          title: record?.dnNo || "Debit Note [ Mill Process ]",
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

  const companyName = company?.companyName || "COMPANY NAME";
  const companyAddress = [
    company?.addressLine1,
    company?.addressLine2,
    [company?.city, company?.state, company?.pincode].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join("\n");

  const tb = record?.taxBreakdown;
  const addDiscount = tb
    ? Number(tb.addAmount || 0)
    : Number(record?.addLessAmount || 0) > 0
    ? Number(record?.addLessAmount || 0)
    : 0;
  const lessDiscount = tb
    ? -Number(tb.lessAmount || 0)
    : Number(record?.addLessAmount || 0) < 0
    ? Number(record?.addLessAmount || 0)
    : 0;
  const gstPercent = Number(tb?.gstPercent || 0);
  const gstAmount = Number(tb?.gstAmount || 0);
  const tdsPercent = Number(tb?.tdsPercent || 0);
  const tdsAmount = Number(tb?.tdsAmount || 0);
  const tcsPercent = Number(tb?.tcsPercent || 0);
  const tcsAmount = Number(tb?.tcsAmount || 0);

  return (
    <DashboardLayout title="Debit Note [ Mill Process ]">
      <div className="space-y-4 pb-10">
        {/* Top Action Bar */}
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
                className="w-9 h-9 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                title="Share"
                className="w-9 h-9 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/[0.08] transition cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goBack}
                title="Close"
                className="w-9 h-9 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/[0.08] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] py-20 text-center text-xs text-slate-500">
            Loading debit note preview...
          </div>
        ) : !record ? (
          <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] py-20 text-center text-xs text-slate-500">
            Mill Process Debit Note not found.
          </div>
        ) : (
          <div className="max-w-[860px] mx-auto">
            <div
              ref={printAreaRef}
              className="bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 p-7 sm:p-9 space-y-5"
            >
              {/* Title + SERVICE */}
              <div className="relative flex items-center justify-center">
                <span className="text-sm font-extrabold tracking-wide uppercase text-slate-900">
                  DEBIT NOTE [ MILL PROCESS ]
                </span>
                <span className="absolute right-0 text-xs font-extrabold tracking-wider uppercase text-slate-300">
                  SERVICE
                </span>
              </div>

              {/* Company Header + Copy Checkboxes */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#0A0E1A] text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {getInitials(companyName)}
                  </div>
                  <div className="text-[11px] leading-relaxed text-slate-600">
                    <div className="text-sm font-extrabold text-slate-900 uppercase">
                      {companyName}
                    </div>
                    {companyAddress && (
                      <div className="whitespace-pre-line">{companyAddress}</div>
                    )}
                    {company?.gstNumber && (
                      <div className="font-semibold text-slate-800">
                        GSTN. {company.gstNumber}
                      </div>
                    )}
                    {company?.phone && (
                      <div className="font-semibold text-slate-800">
                        Contact. {companyName} | No. {company.phone}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px] text-slate-700 shrink-0">
                  {COPY_OPTIONS.map((opt) => (
                    <label
                      key={opt}
                      className="flex items-center gap-2 cursor-pointer select-none"
                    >
                      <input
                        type="radio"
                        name="dnCopyType"
                        checked={copyType === opt}
                        onChange={() => setCopyType(opt)}
                        className="accent-slate-800"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Party Detail + Debit Note / Invoice Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-200 pb-4 text-[11px]">
                <div className="space-y-0.5 sm:border-r sm:border-slate-200 sm:pr-4">
                  <div className="text-xs font-bold text-slate-900 mb-1">
                    Party Detail.
                  </div>
                  <div className="font-semibold text-slate-900 uppercase">
                    {record.partyName || "-"}
                  </div>
                  {record.partyAddress && (
                    <div>
                      <span className="font-bold text-slate-900">Address.</span>{" "}
                      {record.partyAddress}
                    </div>
                  )}
                  {record.partyGst && (
                    <div>
                      <span className="font-bold text-slate-900">GSTN.</span>{" "}
                      {record.partyGst}
                    </div>
                  )}
                  {record.partyMobile && (
                    <div>
                      <span className="font-bold text-slate-900">Contact.</span>{" "}
                      {record.partyMobile}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-start justify-between border-b border-slate-100 pb-2">
                    <div>
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Debit Note No:
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">{record.dnNo}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Date:
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {fmtDate(record.dnDate)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start justify-between border-b border-slate-100 pb-2">
                    <div>
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Invoice No:
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {record.invoiceNo || "-"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Date:
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {fmtDate(record.dnDate)}
                      </div>
                    </div>
                  </div>

                  <div className="border-b border-slate-100 pb-2">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      Exremark:
                    </div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {record.remarks || ""}
                    </div>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                      <th className="py-2 px-2.5 text-left w-10">Sr.</th>
                      <th className="py-2 px-2.5 text-left">Design &amp; Material SKU</th>
                      <th className="py-2 px-2.5 text-left">Process</th>
                      <th className="py-2 px-2.5 text-right">Qty.</th>
                      <th className="py-2 px-2.5 text-right">Rate</th>
                      <th className="py-2 px-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(record.items || []).map((it, idx) => (
                      <tr key={it.id || idx}>
                        <td className="py-2.5 px-2.5 text-slate-600">{idx + 1}</td>
                        <td className="py-2.5 px-2.5">
                          <div className="font-semibold text-slate-900">
                            {it.designMaterial || "-"}
                          </div>
                          <div className="text-[10px] text-slate-600">
                            {it.materialName || "-"}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5">
                          <div className="text-slate-900">
                            {it.processName || "Mill Process"}
                          </div>
                          <div className="text-[10px] text-slate-600">
                            {it.mprNo || "-"}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums">
                          {fmtQtyPlain(it.dnQty)} {it.unit}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums">
                          ₹ {fmtMoney(it.dnRate)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-semibold tabular-nums">
                          ₹ {fmtMoney(it.dnAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-b border-slate-200 font-bold text-slate-900">
                      <td colSpan={3} className="py-2 px-2.5">
                        Total
                      </td>
                      <td className="py-2 px-2.5 text-right tabular-nums">
                        {fmtQtyPlain(record.qty)}
                      </td>
                      <td className="py-2 px-2.5 text-right">-</td>
                      <td className="py-2 px-2.5 text-right tabular-nums">
                        ₹ {fmtMoney(record.grossAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Tax & Totals Summary */}
              <div className="flex justify-end">
                <div className="w-72 space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-700">Gross Amount</span>
                    <span className="font-bold tabular-nums">
                      {fmtMoney(record.grossAmount)} ₹
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Add Discount</span>
                    <span className="font-semibold tabular-nums">
                      {fmtMoney(addDiscount)} ₹
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Less Discount</span>
                    <span className="font-semibold tabular-nums">
                      {fmtMoney(lessDiscount)} ₹
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">GST ({gstPercent}%)</span>
                    <span className="font-semibold tabular-nums">
                      {fmtMoney(gstAmount)} ₹
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">TDS ({tdsPercent}%)</span>
                    <span className="font-semibold tabular-nums">
                      {tdsAmount > 0 ? `-${fmtMoney(tdsAmount)}` : "0.00"} ₹
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">TCS ({tcsPercent}%)</span>
                    <span className="font-semibold tabular-nums">
                      {fmtMoney(tcsAmount)} ₹
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Round Off</span>
                    <span className="font-semibold tabular-nums">
                      {fmtMoney(record.roundOffValue)} ₹
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1 text-xs font-extrabold text-slate-900">
                    <span>Total</span>
                    <span className="tabular-nums">{fmtMoney(record.netAmount)} ₹</span>
                  </div>
                </div>
              </div>

              {/* Authorized Signatory */}
              <div className="flex items-end justify-end pt-4 text-[11px]">
                <div className="text-right">
                  <div className="italic text-slate-300 text-xs mb-1">signature</div>
                  <div className="border-t border-slate-300 pt-1 text-[10px] font-bold text-slate-800 uppercase">
                    For {companyName}
                  </div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Authorized Signatory
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 text-center text-[10px] text-slate-500">
                Thank you for your business!
                {company?.phone ? ` For any inquiries, please contact us at ${company.phone}` : ""}
                {company?.email ? ` or ${company.email}` : ""}.
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
