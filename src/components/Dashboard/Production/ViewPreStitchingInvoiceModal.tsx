"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Printer, Share2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import { downloadDocumentPdf } from "@/lib/downloadDocumentPdf";
import {
  PreStitchingInvoiceRecord,
  preStitchingInvoiceService,
} from "./services/preStitchingInvoice.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const str = String(val);
  const ymd = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function fmtMoney(val: number | string | undefined | null): string {
  const n = Number(val || 0);
  return `₹ ${n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function ViewPreStitchingInvoiceModal({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<PreStitchingInvoiceRecord | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () => {
    router.push("/dashboard/production/in-house/pre-stitching/invoice");
  };

  useEffect(() => {
    let active = true;
    preStitchingInvoiceService
      .getAll()
      .then((res) => {
        if (!active) return;
        const found = (res.invoices || []).find((r) => r.id === id) || null;
        setRecord(found);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Pre Stitching Invoice record.");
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

  const companyName =
    company?.legalName || company?.companyName || "OrderOS Company";

  const companyAddressLines = useMemo(() => {
    if (!company) return [];
    return [
      company.billingAddress1 || company.addressLine1,
      company.billingAddress2 || company.addressLine2,
      company.billingAddress3 || company.billingArea,
      [
        company.billingCity || company.city,
        company.billingState || company.state,
        company.billingPincode || company.pincode,
      ]
        .filter(Boolean)
        .join(", "),
    ].filter((l): l is string => Boolean(l && l.trim()));
  }, [company]);

  const contactName = company?.billingContactName || company?.ownerName || "";
  const contactPhone = company?.billingContactNo || company?.phone || "";
  const companyEmail = company?.email || "";
  const documentTitle = "INVOICE [ PRE STITCHING ]";

  const handlePrint = () => {
    if (!printAreaRef.current || !record) return;
    printHtmlInIframe(
      printAreaRef.current.outerHTML,
      `${documentTitle} - ${record.psivNo || ""}`
    );
  };

  const handleShare = async () => {
    if (!record) return;
    const text = `${documentTitle} #${record.psivNo} - Party: ${record.partyName || "-"} | Net Amount: ${fmtMoney(record.netAmount)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${documentTitle} #${record.psivNo}`,
          text,
        });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Pre Stitching Invoice details copied to clipboard!");
      }
    } catch (_) {}
  };

  const handleDownload = () => {
    if (!record) return;
    downloadDocumentPdf({
      fileName: `pre-stitching-invoice-${record.psivNo || record.id}.pdf`,
      documentTitle,
      docNo: record.psivNo || "-",
      docDate: record.invoiceDate || record.createdAt,
      company,
      partySectionTitle: "Party Detail.",
      partyName: record.partyName || "-",
      partyAddress: record.partyAddress || "",
      partyGstin: record.partyGstin || "",
      partyPhone: record.partyMobile || "",
      metaRows: [
        { label: "INVOICE TYPE", value: record.invoiceType || "-" },
        { label: "PARTY BILL NO", value: record.partyBillNo || "-" },
        { label: "PAYMENT STATUS", value: record.paymentStatus || "Due" },
      ],
      items: (record.items || []).map((it, idx) => ({
        srNo: idx + 1,
        name: `${it.productSku || "-"} (${it.lotNo || "-"})`,
        hsn: it.partyChallanNo || "-",
        qty: Number(it.qty || 0),
        rate: Number(it.rate || 0),
        total: Number(it.amount || 0),
      })),
      totals: [
        { label: "Sub Total", value: Number(record.subTotal || 0) },
        { label: "Tax Amount", value: Number(record.taxAmount || 0) },
        { label: "Net Amount", value: Number(record.netAmount || 0), bold: true },
        { label: "Paid Amount", value: Number(record.paidAmount || 0) },
      ],
    });
    toast.success(`${documentTitle} PDF downloaded.`);
  };

  return (
    <DashboardLayout title="View Pre Stitching Invoice">
      <div className="space-y-4 pb-8 font-sans">
        {/* Top Toolbar */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 flex items-center justify-between gap-3 shadow-sm print:hidden">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] hover:border-[#E8C16D] text-xs font-semibold text-[#0A0E1A] dark:text-white cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!record}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={!record}
              title="Download PDF"
              className="h-9 w-9 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] hover:bg-[#FFF3D6] dark:hover:bg-[#251F14] text-[#B88728] dark:text-[#E8C16D] ring-2 ring-[#E8C16D]/30 flex items-center justify-center transition-all shadow-xs active:scale-[0.98] cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleShare}
              disabled={!record}
              title="Share"
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] text-[#0A0E1A] dark:text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={goBack}
              title="Close"
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-rose-400 text-[#0A0E1A] dark:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Centered A4 Sheet */}
        {loading ? (
          <div className="max-w-[794px] mx-auto bg-white rounded-2xl p-12 text-center text-sm text-slate-500">
            Loading invoice...
          </div>
        ) : !record ? (
          <div className="max-w-[794px] mx-auto bg-white rounded-2xl p-12 text-center text-sm text-slate-500">
            Pre Stitching Invoice record not found.
          </div>
        ) : (
          <div
            ref={printAreaRef}
            className="max-w-[794px] mx-auto bg-white text-[#0A0E1A] rounded-2xl shadow-2xl p-7 sm:p-10 print:shadow-none print:rounded-none"
          >
            <div className="flex items-center justify-between mb-5">
              <div className="w-24" />
              <h1 className="text-center text-sm sm:text-base font-black tracking-wide uppercase">
                {documentTitle}
              </h1>
              <div className="w-24 text-right text-[10px] font-bold uppercase text-slate-400">
                {record.invoiceType}
              </div>
            </div>

            {/* Company & Meta */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[#0A0E1A] text-[#E8C16D] flex items-center justify-center font-black text-base shrink-0 overflow-hidden">
                  {company?.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={company.logoUrl}
                      alt={companyName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    companyName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="text-[11px] leading-relaxed text-slate-600">
                  <div className="text-xs sm:text-sm font-black text-[#0A0E1A] uppercase">
                    {companyName}
                  </div>
                  {companyAddressLines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                  {(company?.gstNumber ||
                    (company as unknown as Record<string, string>)?.gstin) && (
                    <div className="font-bold text-[#0A0E1A]">
                      GSTN.{" "}
                      {company?.gstNumber ||
                        (company as unknown as Record<string, string>)?.gstin}
                    </div>
                  )}
                  {(contactName || contactPhone) && (
                    <div className="font-semibold text-[#0A0E1A]">
                      Contact.{" "}
                      {[contactName, contactPhone].filter(Boolean).join(" | No. ")}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-right text-[11px] leading-relaxed text-slate-600 ml-auto">
                <div>
                  Date.{" "}
                  <span className="font-semibold text-[#0A0E1A]">
                    {fmtDate(record.invoiceDate)}
                  </span>
                </div>
                <div>
                  No.{" "}
                  <span className="font-bold text-[#0A0E1A]">{record.psivNo}</span>
                </div>
                <div>
                  Party Bill No.{" "}
                  <span className="font-semibold text-[#0A0E1A]">
                    {record.partyBillNo || "-"}
                  </span>
                </div>
                <div>
                  Status.{" "}
                  <span className="font-bold text-[#0A0E1A]">
                    {record.paymentStatus || "Due"}
                  </span>
                </div>
              </div>
            </div>

            {/* Party Detail */}
            <div className="py-4 border-b border-slate-200 text-[11px] flex flex-wrap justify-between gap-4">
              <div>
                <div className="text-slate-500 font-semibold">Party Detail.</div>
                <div className="font-black text-[#0A0E1A] uppercase text-xs mt-0.5">
                  {record.partyName || "-"}
                </div>
                {record.partyAddress && (
                  <div className="text-slate-600 mt-0.5">
                    Address. {record.partyAddress}
                  </div>
                )}
                {record.partyGstin && (
                  <div className="text-slate-600">GSTN. {record.partyGstin}</div>
                )}
                {record.partyMobile && (
                  <div className="text-slate-600">
                    Contact. {record.partyMobile}
                  </div>
                )}
              </div>
              <div className="text-right">
                <div className="text-slate-500">Party Challan No.</div>
                <div className="font-mono font-semibold text-[#0A0E1A] mt-0.5">
                  {(record.partyChallanNos || []).join(", ") || "-"}
                </div>
              </div>
            </div>

            {/* Items Table */}
            <div className="py-5">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-y border-slate-200">
                    <th className="py-2 px-3">Sr.</th>
                    <th className="py-2 px-3">Lot &amp; Product SKU.</th>
                    <th className="py-2 px-3">Challan No.</th>
                    <th className="py-2 px-3">Process.</th>
                    <th className="py-2 px-3 text-right">Qty.</th>
                    <th className="py-2 px-3 text-right">Rate.</th>
                    <th className="py-2 px-3 text-right">Tax %</th>
                    <th className="py-2 px-3 text-right">Amount.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(record.items || []).map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 font-mono">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#0A0E1A]">{it.lotNo || "-"}</div>
                        <div className="text-[11px] text-slate-500">
                          {it.productSku || "-"}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {it.partyChallanNo || "-"}
                      </td>
                      <td className="py-2.5 px-3">{it.processName || "-"}</td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {Number(it.qty || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        ₹ {Number(it.rate || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {Number(it.taxPct || 0)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {fmtMoney(it.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals */}
              <div className="mt-4 flex justify-end">
                <div className="w-64 space-y-1.5 text-xs border-t border-slate-200 pt-3">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Sub Total</span>
                    <span className="font-mono font-semibold">
                      {fmtMoney(record.subTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Tax Amount</span>
                    <span className="font-mono font-semibold">
                      {fmtMoney(record.taxAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Additional Expense</span>
                    <span className="font-mono font-semibold">
                      {fmtMoney(record.additionalExpense)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1.5 font-black text-sm">
                    <span>Net Amount</span>
                    <span className="font-mono">{fmtMoney(record.netAmount)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Paid Amount</span>
                    <span className="font-mono">{fmtMoney(record.paidAmount)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Signature Footer */}
            <div className="pt-8 mt-6 border-t border-slate-200 flex items-end justify-between text-[11px]">
              <div>
                <div className="text-[10px] text-slate-400 uppercase">
                  PREPARED BY
                </div>
                <div className="font-bold text-[#0A0E1A] mt-1">
                  {record.preparedBy || "-"}
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] text-slate-400 italic mb-2 border-b border-slate-300 w-36 ml-auto pb-0.5">
                  signature
                </div>
                <div className="font-bold text-[#0A0E1A] uppercase">
                  For {companyName}
                </div>
                <div className="text-[9px] text-slate-500 uppercase">
                  AUTHORIZED SIGNATORY
                </div>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 text-[10px] text-slate-500 text-center">
              Thank you for your business!
              {contactPhone ? ` Contact: ${contactPhone}` : ""}
              {companyEmail ? ` | ${companyEmail}` : ""}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
