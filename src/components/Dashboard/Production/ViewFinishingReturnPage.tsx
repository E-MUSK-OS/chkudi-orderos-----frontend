"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Printer, Share2, Shirt, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import { downloadDocumentPdf } from "@/lib/downloadDocumentPdf";
import { finishingReturnService, type FinishingReturnRecord } from "./services/finishingReturn.service";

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

function fmtQty(num: number | string | undefined | null): string {
  const n = Number(num || 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, "");
}

export default function ViewFinishingReturnPage({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<FinishingReturnRecord | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () => router.push("/dashboard/production/in-house/finishing/return");

  useEffect(() => {
    let active = true;
    finishingReturnService
      .getAll()
      .then((res) => {
        if (!active) return;
        setRecord((res.returns || []).find((r) => r.id === id) || null);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Finishing Return record.");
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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push("/dashboard/production/in-house/finishing/return");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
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
  const documentTitle = "RETURN [ FINISHING ]";

  const sizeBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const detail of record?.pcsDetails || []) {
      const sz = (detail.size || "-").trim() || "-";
      map.set(sz, (map.get(sz) || 0) + Number(detail.returnQty || 0));
    }
    const entries = Array.from(map.entries());
    const total = entries.reduce((sum, [, qty]) => sum + qty, 0) || Number(record?.returnQty || 0);
    return { entries, total };
  }, [record]);

  const detailRows = useMemo(() => {
    return (record?.pcsDetails || []).map((detail, idx) => {
      const issuedQty = Number(detail.issuedQty || 0);
      const pastQty = Number(detail.pastQty || 0);
      const pastShortQty = Number(detail.pastShortQty || 0);
      const pendingQty = Math.max(0, issuedQty - pastQty - pastShortQty);
      const receiveQty = Number(detail.returnQty || 0);
      const shortQty = Number(detail.shortQty || 0);
      const stockIn = detail.stockIn === undefined ? true : Boolean(detail.stockIn);
      const stockQty = stockIn
        ? detail.stockInQty === undefined || detail.stockInQty === null
          ? receiveQty
          : Number(detail.stockInQty || 0)
        : 0;
      return {
        srNo: idx + 1,
        barCode: "",
        size: detail.size || "-",
        issuedQty,
        pastQty,
        pastShortQty,
        pendingQty,
        receiveQty,
        shortQty,
        stockQty,
      };
    });
  }, [record]);

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    printHtmlInIframe(printAreaRef.current.outerHTML, `${documentTitle} - ${record?.fprNo || ""}`);
  };

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: `${documentTitle} - ${record?.fprNo || ""}`, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied to clipboard.");
      }
    } catch {
      // User cancelled share dialog
    }
  };

  const handleDownload = () => {
    if (!record) return;
    const totalReceive = detailRows.reduce((sum, r) => sum + r.receiveQty, 0);
    const totalShort = detailRows.reduce((sum, r) => sum + r.shortQty, 0);
    const totalStock = detailRows.reduce((sum, r) => sum + r.stockQty, 0);
    downloadDocumentPdf({
      fileName: `finishing-return-${record.fprNo || record.id}.pdf`,
      documentTitle,
      isChallan: true,
      docNo: record.fprNo || "-",
      docDate: record.returnDate || record.createdAt,
      company,
      partySectionTitle: "Party Detail.",
      partyName: record.partyName || "-",
      partyAddress: "",
      partyGstin: "",
      partyPhone: "",
      metaRows: [
        { label: "PRODUCT SKU", value: record.productSku || "-" },
        { label: "LOT NO", value: record.lotNo || "-" },
        { label: "PROCESS NAME", value: record.processName || "Finishing" },
      ],
      items: detailRows.map((row) => ({
        srNo: row.srNo,
        name: `Size ${row.size}`,
        hsn: "-",
        qty: row.receiveQty,
        rate: Number(record.processRate || 0),
        total: row.receiveQty * Number(record.processRate || 0),
      })),
      totals: [
        { label: "Total Receive Qty", value: totalReceive, bold: true },
        { label: "Total Short Qty", value: totalShort, bold: false },
        { label: "Total Stock Qty", value: totalStock, bold: true },
      ],
    });
    toast.success(`${documentTitle} PDF downloaded.`);
  };

  return (
    <DashboardLayout title="View Finishing Return">
      <div className="space-y-4 pb-8 font-sans">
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
            Finishing Return record not found.
          </div>
        ) : (
          <div
            ref={printAreaRef}
            className="max-w-[900px] mx-auto bg-white text-[#0A0E1A] rounded-2xl shadow-2xl p-7 sm:p-10 print:shadow-none print:rounded-none"
          >
            <h1 className="text-center text-sm sm:text-base font-black tracking-wide uppercase mb-5">
              {documentTitle}
            </h1>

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
                  Date. <span className="font-semibold text-[#0A0E1A]">{fmtDate(record.returnDate)}</span>
                </div>
                <div>
                  No. <span className="font-bold text-[#0A0E1A]">{record.fprNo}</span>
                </div>
                <div className="font-bold text-[#0A0E1A] uppercase mt-0.5">{record.partyName || "-"}</div>
                <div className="font-semibold">{record.lotNo || "-"}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 py-5 border-b border-slate-300 items-center">
              <div className="sm:col-span-2 flex justify-center">
                <div className="w-24 h-24 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden text-slate-400">
                  <Shirt className="w-10 h-10" />
                </div>
              </div>

              <div className="sm:col-span-5 text-[11px] space-y-1.5 sm:border-r border-slate-200 sm:pr-3">
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1">
                  <span className="text-slate-500 uppercase">PRODUCT SKU.</span>
                  <span className="font-bold text-[#0A0E1A] text-right">{record.productSku || "-"}</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1">
                  <span className="text-slate-500 uppercase">LOT NO.</span>
                  <span className="font-bold text-[#0A0E1A]">{record.lotNo || "-"}</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1">
                  <span className="text-slate-500 uppercase">CATEGORY.</span>
                  <span className="font-semibold text-[#0A0E1A]">-</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1">
                  <span className="text-slate-500 uppercase">COLOR.</span>
                  <span className="font-semibold text-[#0A0E1A]">-</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 uppercase">PROCESS NAME.</span>
                  <span className="font-semibold text-[#0A0E1A]">{record.processName || "Finishing"}</span>
                </div>
              </div>

              <div className="sm:col-span-5 space-y-2 text-[11px]">
                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-center border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                        <th className="py-1.5 px-2">Size</th>
                        {sizeBreakdown.entries.map(([size]) => (
                          <th key={size} className="py-1.5 px-2 border-l border-slate-200">
                            {size}
                          </th>
                        ))}
                        <th className="py-1.5 px-2 border-l border-slate-200">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="py-1.5 px-2 font-bold text-slate-700">Qty</td>
                        {sizeBreakdown.entries.map(([size, qty]) => (
                          <td key={size} className="py-1.5 px-2 border-l border-slate-200 font-mono">
                            {fmtQty(qty)}
                          </td>
                        ))}
                        <td className="py-1.5 px-2 border-l border-slate-200 font-bold font-mono">
                          {fmtQty(sizeBreakdown.total)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-between items-center text-[10px] pt-1 border-b border-slate-100 pb-1">
                  <span className="text-slate-500 uppercase">REF. PARTY NAME.</span>
                  <span className="font-bold text-[#0A0E1A] uppercase">{record.partyName || "-"}</span>
                </div>
              </div>
            </div>

            <div className="py-5 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs border border-slate-200">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <th className="py-2 px-2.5 text-center border-r border-slate-200">Sr.</th>
                    <th className="py-2 px-2.5 border-r border-slate-200">Bar Code</th>
                    <th className="py-2 px-2.5 text-center border-r border-slate-200">Size.</th>
                    <th className="py-2 px-2.5 text-right border-r border-slate-200">Issue Qty.</th>
                    <th className="py-2 px-2.5 text-right border-r border-slate-200">Prev Qty.</th>
                    <th className="py-2 px-2.5 text-right border-r border-slate-200">Prev Short Qty.</th>
                    <th className="py-2 px-2.5 text-right border-r border-slate-200">Pending Qty.</th>
                    <th className="py-2 px-2.5 text-right border-r border-slate-200">Receive Qty.</th>
                    <th className="py-2 px-2.5 text-right border-r border-slate-200">Short Qty.</th>
                    <th className="py-2 px-2.5 text-right">Stock Qty.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {detailRows.map((row) => (
                    <tr key={row.srNo}>
                      <td className="py-2 px-2.5 text-center border-r border-slate-200">{row.srNo}</td>
                      <td className="py-2 px-2.5 border-r border-slate-200 font-mono">{row.barCode}</td>
                      <td className="py-2 px-2.5 text-center font-semibold border-r border-slate-200">{row.size}</td>
                      <td className="py-2 px-2.5 text-right font-mono border-r border-slate-200">{fmtQty(row.issuedQty)}</td>
                      <td className="py-2 px-2.5 text-right font-mono border-r border-slate-200">{fmtQty(row.pastQty)}</td>
                      <td className="py-2 px-2.5 text-right font-mono border-r border-slate-200">{fmtQty(row.pastShortQty)}</td>
                      <td className="py-2 px-2.5 text-right font-mono border-r border-slate-200">{fmtQty(row.pendingQty)}</td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold border-r border-slate-200">{fmtQty(row.receiveQty)}</td>
                      <td className="py-2 px-2.5 text-right font-mono border-r border-slate-200">{fmtQty(row.shortQty)}</td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold">{fmtQty(row.stockQty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-8 mt-6 border-t border-slate-300 flex flex-wrap items-end justify-between gap-5 text-[11px]">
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
