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
  FinishingInvoiceRecord,
  finishingInvoiceService,
} from "./services/finishingInvoice.service";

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

function fmtQty(val: number | string | undefined | null): string {
  return Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ViewFinishingInvoiceModal({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<FinishingInvoiceRecord | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () => {
    router.push("/dashboard/production/in-house/finishing/invoice");
  };

  useEffect(() => {
    let active = true;
    finishingInvoiceService
      .getAll()
      .then((res) => {
        if (!active) return;
        const found = (res.invoices || []).find((r) => r.id === id) || null;
        setRecord(found);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Finishing Invoice record.");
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
  const invoiceTypeTitle = String(record?.invoiceType || "INVOICE")
    .trim()
    .toUpperCase();
  const documentTitle = `(${invoiceTypeTitle}) [ FINISHING ]`;

  const itemTotals = useMemo(
    () =>
      (record?.items || []).reduce(
        (totals, item) => ({
          qty: totals.qty + Number(item.qty || 0),
          shortQty: totals.shortQty + Number(item.shortQty || 0),
          rate: totals.rate + Number(item.rate || 0),
          amount: totals.amount + Number(item.amount || 0),
        }),
        { qty: 0, shortQty: 0, rate: 0, amount: 0 }
      ),
    [record?.items]
  );

  const handlePrint = () => {
    if (!printAreaRef.current || !record) return;
    printHtmlInIframe(
      printAreaRef.current.outerHTML,
      `${documentTitle} - ${record.fpivNo || ""}`
    );
  };

  const handleShare = async () => {
    if (!record) return;
    const text = `${documentTitle} #${record.fpivNo} - Party: ${record.partyName || "-"} | Net Amount: ${fmtMoney(record.netAmount)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${documentTitle} #${record.fpivNo}`,
          text,
        });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Finishing Invoice details copied to clipboard!");
      }
    } catch {}
  };

  const handleDownload = () => {
    if (!record) return;
    downloadDocumentPdf({
      fileName: `finishing-invoice-${record.fpivNo || record.id}.pdf`,
      documentTitle,
      docNo: record.fpivNo || "-",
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
    <DashboardLayout title="View Finishing Invoice">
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
            Finishing Invoice record not found.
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
              <div className="w-40 text-right text-[10px] font-bold uppercase text-slate-400">
                <div className="mb-2 text-[12px]">SERVICE</div>
                <div className="space-y-1 text-left text-[10px] font-medium normal-case text-[#0A0E1A]">
                  {["Original for Recipient", "Duplicate for Transporter", "Triplicate for Supplier"].map((copy) => (
                    <div key={copy} className="flex items-center gap-2">
                      <span className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-slate-400" />
                      <span>{copy}</span>
                    </div>
                  ))}
                </div>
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
                <div className="text-slate-400">{record.invoiceType || "Invoice"}</div>
              </div>
            </div>

            {/* Party Detail */}
            <div className="py-4 border-b border-slate-200 text-[11px] grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <div className="sm:border-l sm:border-slate-300 sm:pl-4 grid grid-cols-2 gap-x-4 content-start">
                <div>
                  <div className="text-slate-500 uppercase tracking-wide text-[9px]">Invoice No.</div>
                  <div className="font-semibold text-[#0A0E1A] mt-0.5">{record.fpivNo || "-"}</div>
                </div>
                <div className="text-right">
                  <div className="text-slate-500 uppercase tracking-wide text-[9px]">Date.</div>
                  <div className="font-semibold text-[#0A0E1A] mt-0.5">{fmtDate(record.invoiceDate)}</div>
                </div>
                <div className="col-span-2 border-b border-slate-200 py-2 mt-1">
                  <div className="text-slate-500 uppercase tracking-wide text-[9px]">Party Bill No.</div>
                  <div className="font-semibold text-[#0A0E1A] mt-0.5">{record.partyBillNo || "-"}</div>
                </div>
              </div>
            </div>

            {/* Items Table */}
            <div className="py-5">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-y border-slate-200">
                    <th className="py-2 px-3">Sr.</th>
                    <th className="py-2 px-3">Product &amp; Lot.</th>
                    <th className="py-2 px-3">Process Name.</th>
                    <th className="py-2 px-3">Party Challan No.</th>
                    <th className="py-2 px-3 text-right">Received Qty.</th>
                    <th className="py-2 px-3 text-right">Short Qty.</th>
                    <th className="py-2 px-3 text-right">Rate.</th>
                    <th className="py-2 px-3 text-right">Amount.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(record.items || []).map((it, idx) => (
                    <tr key={idx} className="print:break-inside-avoid">
                      <td className="py-2.5 px-3 font-mono">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#0A0E1A]">{it.lotNo || "-"}</div>
                        <div className="text-[11px] text-slate-500">
                          {it.productSku || "-"}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">{it.processName || "-"}</td>
                      <td className="py-2.5 px-3 font-mono">
                        {it.partyChallanNo || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {fmtQty(it.qty)} Pcs
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {fmtQty(it.shortQty)} Pcs
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right font-mono">
                        ₹ {Number(it.rate || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right font-mono font-bold">
                        {fmtMoney(it.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {!!record.items?.length && (
                  <tfoot>
                    <tr className="border-y border-slate-200 bg-slate-50 font-bold text-[#0A0E1A]">
                      <td className="py-2.5 px-3" colSpan={4}>Total</td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {fmtQty(itemTotals.qty)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {fmtQty(itemTotals.shortQty)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right font-mono">
                        {fmtMoney(itemTotals.rate)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right font-mono">
                        {fmtMoney(itemTotals.amount)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>


            </div>

            {/* Invoice amount summary */}
            <div className="ml-auto mt-3 w-full max-w-[260px] space-y-1 border-t border-slate-200 pt-3 text-[11px]">
              <div className="flex items-center justify-between gap-4 font-semibold">
                <span>Gross Amount</span>
                <span className="font-mono">{fmtMoney(record.grossAmount ?? record.subTotal ?? itemTotals.amount)}</span>
              </div>
              {!!record.addLessBreakdown && <>
                <div className="flex items-center justify-between gap-4 text-slate-600"><span>Add Amount</span><span className="font-mono">{fmtMoney(record.addLessBreakdown.addAmount)}</span></div>
                <div className="flex items-center justify-between gap-4 text-slate-600"><span>Less Amount</span><span className="font-mono">{fmtMoney(-Number(record.addLessBreakdown.lessAmount || 0))}</span></div>
                <div className="flex items-center justify-between gap-4 text-slate-600"><span>GST ({fmtQty(record.addLessBreakdown.gstPercent)}%)</span><span className="font-mono">{fmtMoney(record.addLessBreakdown.gstAmount)}</span></div>
                <div className="flex items-center justify-between gap-4 text-slate-600"><span>TDS</span><span className="font-mono">{fmtMoney(-Number(record.addLessBreakdown.tdsAmount || 0))}</span></div>
                <div className="flex items-center justify-between gap-4 text-slate-600"><span>TCS</span><span className="font-mono">{fmtMoney(record.addLessBreakdown.tcsAmount)}</span></div>
              </>}
              <div className="flex items-center justify-between gap-4 text-slate-600"><span>Round Off</span><span className="font-mono">{fmtMoney(record.roundOffValue ?? record.roundOff ?? 0)}</span></div>
              <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-2 text-xs font-black">
                <span>Total</span>
                <span className="font-mono text-[#0A0E1A]">{fmtMoney(record.netAmount)}</span>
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
