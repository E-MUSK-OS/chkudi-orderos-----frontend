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
  inHouseJobWorkOrderService,
  type InHouseJobWorkOrderRecord,
} from "./services/inHouseJobWorkOrder.service";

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

function fmtQty(n: number | undefined | null): string {
  const num = Number(n || 0);
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, "");
}

export default function ViewInHouseJobWorkOrderPage({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<InHouseJobWorkOrderRecord | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () => router.push("/dashboard/production/in-house/job-work/order");

  useEffect(() => {
    let active = true;
    inHouseJobWorkOrderService
      .getAll()
      .then((res) => {
        if (!active) return;
        setRecord((res.records || []).find((r) => r.id === id) || null);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Job Work Order.");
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push("/dashboard/production/in-house/job-work/order");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const companyName = company?.legalName || company?.companyName || "OrderOS Company";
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
    ].filter((line): line is string => Boolean(line && line.trim()));
  }, [company]);

  const contactName = company?.billingContactName || company?.ownerName || "";
  const contactPhone = company?.billingContactNo || company?.phone || "";
  const companyEmail = company?.email || "";
  const companyWebsite = company?.website || "";
  const documentTitle = "ORDER [ JOB WORK - IN HOUSE ]";

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    printHtmlInIframe(printAreaRef.current.outerHTML, `${documentTitle} - ${record?.orderNo || ""}`);
  };

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: `${documentTitle} - ${record?.orderNo || ""}`, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied to clipboard.");
      }
    } catch {
      // cancelled
    }
  };

  const handleDownload = () => {
    if (!record) return;
    downloadDocumentPdf({
      fileName: `job-work-order-${record.orderNo || record.id}.pdf`,
      documentTitle,
      isChallan: false,
      docNo: record.orderNo || "-",
      docDate: record.orderDate || record.createdAt,
      company,
      partySectionTitle: "Party Details.",
      partyName: record.partyName || "-",
      partyAddress: record.partyAddress || "",
      partyGstin: "",
      partyPhone: record.partyMobile || "",
      metaRows: [
        { label: "PROCESS NAME", value: record.processName || "-" },
        { label: "EXP. REQUIRED DATE", value: fmtDate(record.expRequiredDate) },
        { label: "REMARK", value: record.remarks || "-" },
      ],
      items: (record.items || []).map((it, idx) => ({
        srNo: idx + 1,
        name: it.designSku || "-",
        hsn: "-",
        qty: Number(it.orderQty || 0),
        rate: Number(it.rate || 0),
        total: Number(it.amount || 0),
      })),
      totals: [
        { label: "Total Qty", value: Number(record.orderQty || 0), bold: true },
        { label: "Total Amount", value: Number(record.totalAmount || 0), bold: true },
      ],
    });
    toast.success(`${documentTitle} PDF downloaded.`);
  };

  const totalOrderQty = useMemo(
    () => (record?.items || []).reduce((sum, it) => sum + Number(it.orderQty || 0), 0),
    [record]
  );
  const totalAmount = useMemo(
    () => (record?.items || []).reduce((sum, it) => sum + Number(it.amount || 0), 0),
    [record]
  );

  return (
    <DashboardLayout title="View Job Work Order">
      <div className="space-y-4 pb-8 font-sans">
        {/* Toolbar (hidden on print) */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 flex items-center justify-between gap-3 shadow-sm print:hidden">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] hover:border-[#E8C16D] text-xs font-semibold text-[#0A0E1A] dark:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!record}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!record}
              className="h-9 w-9 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              disabled={!record}
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] text-[#0A0E1A] dark:text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={goBack}
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-rose-400 text-[#0A0E1A] dark:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="max-w-[900px] mx-auto bg-white rounded-2xl p-12 text-center text-sm text-slate-500">
            Loading document...
          </div>
        ) : !record ? (
          <div className="max-w-[900px] mx-auto bg-white rounded-2xl p-12 text-center text-sm text-slate-500">
            Job Work Order record not found.
          </div>
        ) : (
          <div
            ref={printAreaRef}
            className="max-w-[900px] mx-auto bg-white text-[#0A0E1A] rounded-2xl shadow-2xl p-7 sm:p-10 print:shadow-none print:rounded-none"
          >
            <h1 className="text-center text-sm sm:text-base font-black tracking-wide uppercase mb-5">
              {documentTitle}
            </h1>

            {/* Company Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-300">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[#0A0E1A] text-[#E8C16D] flex items-center justify-center font-black text-base shrink-0 overflow-hidden">
                  {company?.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={company.logoUrl} alt={companyName} className="w-full h-full object-cover" />
                  ) : (
                    companyName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="text-[11px] leading-relaxed text-slate-600">
                  <div className="text-xs sm:text-sm font-black text-[#0A0E1A] uppercase">{companyName}</div>
                  {companyAddressLines.map((line, index) => (
                    <div key={index}>{line}</div>
                  ))}
                  {company?.gstNumber && (
                    <div className="font-bold text-[#0A0E1A]">GSTN. {company.gstNumber}</div>
                  )}
                  {(contactName || contactPhone) && (
                    <div className="font-semibold text-[#0A0E1A]">
                      Contact. {[contactName, contactPhone].filter(Boolean).join(" | No. ")}
                    </div>
                  )}
                </div>
              </div>
              <div className="text-right text-[11px] leading-relaxed text-slate-600 ml-auto">
                <div>
                  Date. <span className="font-semibold text-[#0A0E1A]">{fmtDate(record.orderDate)}</span>
                </div>
                <div>
                  No. <span className="font-bold text-[#0A0E1A]">{record.orderNo}</span>
                </div>
              </div>
            </div>

            {/* Party Details & Meta */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 py-5 border-b border-slate-300 text-[11px]">
              <div className="sm:col-span-7 space-y-1 sm:border-r border-slate-200 sm:pr-4">
                <div className="font-bold text-[#0A0E1A] mb-1.5">Party Details.</div>
                <div className="font-semibold text-[#0A0E1A]">{record.partyName || "-"}</div>
                <div className="text-slate-600">Address. {record.partyAddress || "-"}</div>
                <div className="text-slate-600">GSTN. -</div>
                <div className="text-slate-600">Contact. {record.partyMobile || "-"}</div>
              </div>
              <div className="sm:col-span-5 space-y-3">
                <div>
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">PROCESS NAME</div>
                  <div className="font-bold text-[#0A0E1A] mt-0.5">{record.processName || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">EXP. REQUIRED DATE</div>
                  <div className="font-bold text-[#0A0E1A] mt-0.5">{fmtDate(record.expRequiredDate)}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">REMARK</div>
                  <div className="font-semibold text-[#0A0E1A] mt-0.5">{record.remarks || "—"}</div>
                </div>
              </div>
            </div>

            {/* Design Details */}
            <div className="pt-5">
              <h2 className="text-xs font-black text-[#0A0E1A] mb-2">Design Details</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs border border-slate-200">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="w-12 py-2 px-3 text-center border-r border-slate-200">Sr.</th>
                      <th className="py-2 px-3 border-r border-slate-200">Design SKU.</th>
                      <th className="w-24 py-2 px-3 border-r border-slate-200">Color.</th>
                      <th className="w-28 py-2 px-3 text-right border-r border-slate-200">Qty.</th>
                      <th className="w-24 py-2 px-3 text-right border-r border-slate-200">Rate.</th>
                      <th className="w-28 py-2 px-3 text-right">Amount.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(record.items || []).map((it, idx) => (
                      <tr key={`${it.id}-${idx}`}>
                        <td className="py-2 px-3 text-center border-r border-slate-200">{idx + 1}</td>
                        <td className="py-2 px-3 font-medium border-r border-slate-200">{it.designSku || "-"}</td>
                        <td className="py-2 px-3 border-r border-slate-200">
                          {record.consumptionDetails?.[idx]?.color || "-"}
                        </td>
                        <td className="py-2 px-3 text-right font-mono border-r border-slate-200">
                          {fmtQty(it.orderQty)} {it.unit || "Pcs"}
                        </td>
                        <td className="py-2 px-3 text-right font-mono border-r border-slate-200">
                          ₹ {fmtMoney(it.rate)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold">
                          ₹ {fmtMoney(it.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 font-bold border-t border-slate-200">
                      <td colSpan={3} className="py-2 px-3 text-right border-r border-slate-200">
                        Total
                      </td>
                      <td className="py-2 px-3 text-right font-mono border-r border-slate-200">
                        {fmtQty(totalOrderQty)}
                      </td>
                      <td className="border-r border-slate-200" />
                      <td className="py-2 px-3 text-right font-mono">₹ {fmtMoney(totalAmount)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Material Consumption */}
            <div className="pt-5">
              <h2 className="text-xs font-black text-[#0A0E1A] mb-2">Material Consumption</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs border border-slate-200">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="py-2 px-3 border-r border-slate-200">Design SKU.</th>
                      <th className="py-2 px-3 border-r border-slate-200">Material SKU.</th>
                      <th className="w-24 py-2 px-3 border-r border-slate-200">Color.</th>
                      <th className="w-32 py-2 px-3 text-right border-r border-slate-200">Consumption / Pc.</th>
                      <th className="w-20 py-2 px-3 text-right border-r border-slate-200">Width.</th>
                      <th className="w-20 py-2 px-3 text-right">GSM.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(record.consumptionDetails || []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-3 px-3 text-center text-slate-400">
                          No material consumption details
                        </td>
                      </tr>
                    ) : (
                      (record.consumptionDetails || []).map((c, idx) => (
                        <tr key={`${c.id}-${idx}`}>
                          <td className="py-2 px-3 border-r border-slate-200">{c.designMaterial || "-"}</td>
                          <td className="py-2 px-3 border-r border-slate-200">{c.materialName || "-"}</td>
                          <td className="py-2 px-3 border-r border-slate-200">{c.color || "-"}</td>
                          <td className="py-2 px-3 text-right font-mono border-r border-slate-200">
                            {fmtQty(c.consumptionRate)} Mtr
                          </td>
                          <td className="py-2 px-3 text-right font-mono border-r border-slate-200">
                            {c.width || "-"}
                          </td>
                          <td className="py-2 px-3 text-right font-mono">{c.gsm || ""}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Estimate Details */}
            <div className="pt-5">
              <h2 className="text-xs font-black text-[#0A0E1A] mb-2">Estimate Details</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs border border-slate-200">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="py-2 px-3 border-r border-slate-200">Material SKU.</th>
                      <th className="w-36 py-2 px-3 text-right border-r border-slate-200">Required Qty.</th>
                      <th className="w-36 py-2 px-3 text-right">Issue Qty.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(record.consumptionDetails || []).length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-3 px-3 text-center text-slate-400">
                          No estimate details
                        </td>
                      </tr>
                    ) : (
                      (record.consumptionDetails || []).map((c, idx) => (
                        <tr key={`est-${c.id}-${idx}`}>
                          <td className="py-2 px-3 border-r border-slate-200">{c.materialName || "-"}</td>
                          <td className="py-2 px-3 text-right font-mono border-r border-slate-200">
                            {fmtQty(totalOrderQty * Number(c.consumptionRate || 0))} Mtr
                          </td>
                          <td className="py-2 px-3 text-right font-mono">0 Mtr</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Signatures */}
            <div className="pt-10 mt-6 border-t border-slate-300 flex flex-wrap items-end justify-between gap-5 text-[11px]">
              <div className="min-w-28">
                <div className="text-[10px] text-slate-400 uppercase">PREPARED BY</div>
                <div className="font-bold text-[#0A0E1A] mt-1">{record.preparedBy || "-"}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-400 italic mb-2 border-b border-slate-300 w-36 ml-auto pb-0.5">
                  signature
                </div>
                <div className="font-bold text-[#0A0E1A] uppercase">For {companyName}</div>
                <div className="text-[9px] text-slate-500 uppercase">AUTHORIZED SIGNATORY</div>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 text-[10px] text-slate-500 text-center">
              Thank you for your business!
              {contactPhone ? ` For any inquiries, please contact us at ${contactPhone}` : ""}
              {companyEmail ? ` or ${companyEmail}` : ""}
              {companyWebsite ? `. Visit our website: ${companyWebsite}` : ""}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
