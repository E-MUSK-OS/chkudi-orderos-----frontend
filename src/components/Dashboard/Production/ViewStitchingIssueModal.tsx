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
import type { CuttingLotOption } from "./services/cuttingOrder.service";
import {
  StitchingIssueRecord,
  stitchingIssueService,
} from "./services/stitchingIssue.service";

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

function extractColorFromSku(sku?: string | null): string {
  const s = String(sku || "").trim();
  const idx = s.lastIndexOf("-");
  if (idx !== -1 && idx < s.length - 1) {
    const tail = s.slice(idx + 1).trim();
    if (tail && !/^\d+$/.test(tail)) return tail;
  }
  return "-";
}

export default function ViewStitchingIssueModal({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<StitchingIssueRecord | null>(null);
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () => {
    router.push("/dashboard/production/in-house/stitching/issue");
  };

  useEffect(() => {
    let active = true;
    stitchingIssueService
      .getAll()
      .then((res) => {
        if (!active) return;
        const found = (res.issues || []).find((r) => r.id === id) || null;
        setRecord(found);
        setLots(res.lots || []);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Stitching Issue record.");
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
      if (e.key === "Escape") goBack();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const primaryLotNo = record?.lotNo || record?.lots?.[0]?.lotNo || "-";
  const primarySku = record?.productSku || record?.lots?.[0]?.productSku || "-";

  const lotMeta = useMemo(
    () => lots.find((l) => l.lotNo === primaryLotNo) || null,
    [lots, primaryLotNo]
  );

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

  const companyGstin =
    (company as unknown as Record<string, string>)?.gstNumber ||
    (company as unknown as Record<string, string>)?.gstin ||
    "";
  const contactName = company?.billingContactName || company?.ownerName || "";
  const contactPhone = company?.billingContactNo || company?.phone || "";
  const companyEmail = company?.email || "";
  const companyWebsite =
    (company as unknown as Record<string, string>)?.website ||
    (company as unknown as Record<string, string>)?.websiteUrl ||
    "";

  const sizeBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of record?.bundles || []) {
      const sz = (b.size || "Total").trim() || "Total";
      map.set(sz, (map.get(sz) || 0) + (Number(b.qty) || 0));
    }
    const entries = Array.from(map.entries());
    const total =
      entries.reduce((s, [, q]) => s + q, 0) || Number(record?.qty || 0);
    return { entries, total };
  }, [record]);

  const groupedByLot = useMemo(() => {
    const map = new Map<
      string,
      { lotNo: string; productSku: string; bundles: NonNullable<StitchingIssueRecord["bundles"]> }
    >();
    for (const b of record?.bundles || []) {
      const ln = String(b.lotNo || primaryLotNo).trim() || "-";
      const sku = String(b.productSku || primarySku).trim() || "-";
      if (!map.has(ln)) {
        map.set(ln, { lotNo: ln, productSku: sku, bundles: [] });
      }
      map.get(ln)!.bundles.push(b);
    }
    if (map.size === 0 && record) {
      map.set(primaryLotNo, {
        lotNo: primaryLotNo,
        productSku: primarySku,
        bundles: [],
      });
    }
    return Array.from(map.values());
  }, [record, primaryLotNo, primarySku]);

  const documentTitle = "ISSUE [ STITCHING ]";

  const handlePrint = () => {
    if (!printAreaRef.current || !record) return;
    printHtmlInIframe(
      printAreaRef.current.outerHTML,
      `${documentTitle} - ${record.spiNo || ""}`
    );
  };

  const handleShare = async () => {
    if (!record) return;
    const text = `${documentTitle} #${record.spiNo} - Party: ${
      record.partyName || "-"
    } | Lot: ${primaryLotNo} | SKU: ${primarySku} (Qty: ${sizeBreakdown.total})`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${documentTitle} #${record.spiNo}`,
          text,
        });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Stitching Issue details copied to clipboard!");
      }
    } catch (_) {}
  };

  const handleDownload = () => {
    if (!record) return;
    downloadDocumentPdf({
      fileName: `stitching-issue-${record.spiNo || record.id}.pdf`,
      documentTitle,
      isChallan: true,
      docNo: record.spiNo || "-",
      docDate: record.issueDate || record.createdAt,
      company,
      partySectionTitle: "Party Detail.",
      partyName: record.partyName || "-",
      partyAddress: record.partyAddress || "",
      partyGstin: record.partyGstin || "",
      partyPhone: record.partyMobile || "",
      metaRows: [
        { label: "PRODUCT SKU", value: primarySku },
        { label: "LOT NO", value: primaryLotNo },
        { label: "WORKSITE", value: record.worksiteType || "-" },
        { label: "STATUS", value: record.status || "Accepted" },
      ],
      items: (record.bundles || []).map((b, idx) => ({
        srNo: idx + 1,
        name: `${b.bundleNo || "-"} (${b.lotNo || primaryLotNo})`,
        hsn: b.size || "-",
        qty: Number(b.qty || 0),
        rate: 0,
        total: Number(b.qty || 0),
      })),
      totals: [
        { label: "Total Quantity", value: sizeBreakdown.total, bold: true },
      ],
    });
    toast.success(`${documentTitle} PDF downloaded.`);
  };

  return (
    <DashboardLayout title="View Stitching Issue">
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
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] text-[#0A0E1A] dark:text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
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
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-rose-400 text-slate-500 hover:text-rose-500 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        {loading ? (
          <div className="max-w-4xl mx-auto rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] py-20 text-center text-xs text-slate-400">
            Loading Stitching Issue...
          </div>
        ) : !record ? (
          <div className="max-w-4xl mx-auto rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] py-20 text-center text-xs text-slate-400">
            Stitching Issue record not found.
          </div>
        ) : (
          <div
            ref={printAreaRef}
            className="max-w-4xl mx-auto rounded-2xl bg-white text-slate-900 shadow-xl border border-slate-200 px-8 py-7 sm:px-10 sm:py-8 space-y-6"
          >
            {/* Title */}
            <h1 className="text-center text-sm font-black tracking-wider uppercase text-slate-900">
              {documentTitle}
            </h1>

            {/* Company & Document Meta */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex items-start gap-3.5">
                <div className="h-12 w-12 rounded-xl bg-slate-900 text-[#E8C16D] font-black text-base grid place-items-center shrink-0 overflow-hidden">
                  {company?.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={company.logoUrl}
                      alt={companyName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    companyName
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()
                  )}
                </div>
                <div className="text-[11px] leading-relaxed">
                  <div className="text-sm font-black uppercase text-slate-900">
                    {companyName}
                  </div>
                  {companyAddressLines.map((line, i) => (
                    <div key={i} className="text-slate-600">
                      {line}
                    </div>
                  ))}
                  {companyGstin && (
                    <div className="font-bold text-slate-800 mt-0.5">
                      GSTN. {companyGstin}
                    </div>
                  )}
                  {(contactName || contactPhone) && (
                    <div className="font-bold text-slate-800">
                      Contact. {contactName} {contactPhone ? `| No. ${contactPhone}` : ""}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-right text-[11px] leading-relaxed shrink-0">
                <div>
                  <span className="text-slate-400">Date. </span>
                  <span className="font-bold text-slate-800">
                    {fmtDate(record.issueDate || record.createdAt)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">No. </span>
                  <span className="font-bold font-mono text-slate-900">
                    {record.spiNo}
                  </span>
                </div>
                <div className="font-bold uppercase text-slate-900 mt-0.5">
                  {record.partyName || "-"}
                </div>
                <div className="font-bold font-mono text-slate-700">
                  {primaryLotNo}
                </div>
              </div>
            </div>

            {/* Product Detail + Size Table */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pb-5 border-b border-slate-200 items-start">
              <div className="md:col-span-6 flex items-start gap-4">
                <div className="h-24 w-24 rounded-xl border border-slate-200 bg-slate-50 grid place-items-center shrink-0 overflow-hidden">
                  {lotMeta?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={lotMeta.imageUrl}
                      alt={primarySku}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Shirt className="w-8 h-8 text-slate-300" />
                  )}
                </div>

                <div className="flex-1 divide-y divide-slate-100 text-[11px]">
                  <div className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      PRODUCT SKU.
                    </span>
                    <span className="font-bold text-slate-900 text-right">
                      {primarySku}
                    </span>
                  </div>
                  <div className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      LOT NO.
                    </span>
                    <span className="font-bold font-mono text-slate-900">
                      {primaryLotNo}
                    </span>
                  </div>
                  <div className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      CATEGORY.
                    </span>
                    <span className="font-bold text-slate-900">
                      {lotMeta?.category || "-"}
                    </span>
                  </div>
                  <div className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      COLOR.
                    </span>
                    <span className="font-bold text-slate-900">
                      {lotMeta?.color || extractColorFromSku(primarySku)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="md:col-span-6 space-y-2.5 md:pl-4 md:border-l md:border-slate-200">
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <table className="w-full text-center text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                        <th className="py-1.5 px-2.5">Size</th>
                        {sizeBreakdown.entries.map(([sz]) => (
                          <th key={sz} className="py-1.5 px-2.5">
                            {sz}
                          </th>
                        ))}
                        <th className="py-1.5 px-2.5">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="py-1.5 px-2.5 bg-slate-50 font-bold text-slate-700">
                          Qty
                        </td>
                        {sizeBreakdown.entries.map(([sz, q]) => (
                          <td key={sz} className="py-1.5 px-2.5 font-mono">
                            {fmtQty(q)}
                          </td>
                        ))}
                        <td className="py-1.5 px-2.5 font-mono font-bold text-slate-900">
                          {fmtQty(sizeBreakdown.total)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-slate-100 text-[11px]">
                  <div className="py-1 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      REF. PARTY NAME.
                    </span>
                    <span className="font-bold uppercase text-slate-900">
                      {lotMeta?.partyName || record.partyName || "-"}
                    </span>
                  </div>
                  <div className="py-1 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      REMARKS.
                    </span>
                    <span className="text-slate-700">
                      {record.remarks || ""}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Per-Lot Bundle Tables */}
            <div className="space-y-4">
              {groupedByLot.map((grp) => (
                <div key={grp.lotNo} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>Product SKU: {grp.productSku}</span>
                    <span className="font-mono">Lot No: {grp.lotNo}</span>
                  </div>
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <table className="w-full text-left text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                          <th className="py-2 px-3 w-14">Sr.</th>
                          <th className="py-2 px-3">Bar Code</th>
                          <th className="py-2 px-3">Bundle No.</th>
                          <th className="py-2 px-3 text-right">Qty(PCS).</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {grp.bundles.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-4 text-center text-slate-400"
                            >
                              No bundles
                            </td>
                          </tr>
                        ) : (
                          grp.bundles.map((b, idx) => (
                            <tr key={`${b.bundleNo}-${idx}`}>
                              <td className="py-2 px-3 text-slate-600">
                                {idx + 1}
                              </td>
                              <td className="py-2 px-3 font-mono text-slate-500">
                                {b.cprNo || ""}
                              </td>
                              <td className="py-2 px-3 font-mono font-semibold text-slate-800">
                                {b.bundleNo || "-"}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                                {fmtQty(b.qty)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>

            {/* Signature Footer */}
            <div className="pt-8 border-t border-slate-200 flex flex-wrap items-end justify-between gap-6 text-[11px]">
              <div className="flex flex-wrap items-end gap-10">
                <div>
                  <div className="text-[9px] uppercase font-bold text-slate-400">
                    CHECKED BY
                  </div>
                  <div className="font-bold text-slate-900 mt-1">
                    {record.checkedBy || "-"}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase font-bold text-slate-400">
                    PREPARED BY
                  </div>
                  <div className="font-bold text-slate-900 mt-1">
                    {record.preparedBy || "-"}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase font-bold text-slate-400">
                    ISSUED BY
                  </div>
                  <div className="font-bold text-slate-900 mt-1">
                    {record.issueBy || "-"}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] italic text-slate-400 pb-1 border-b border-slate-300 mb-1">
                  signature
                </div>
                <div className="font-bold uppercase text-slate-900">
                  For {companyName}
                </div>
                <div className="text-[9px] uppercase text-slate-400">
                  AUTHORIZED SIGNATORY
                </div>
              </div>
            </div>

            {/* Contact Line */}
            {(contactPhone || companyEmail || companyWebsite) && (
              <div className="pt-3 border-t border-slate-100 text-center text-[10px] text-slate-500">
                Thank you for your business!{" "}
                {contactPhone || companyEmail
                  ? `Contact: ${[contactPhone, companyEmail]
                      .filter(Boolean)
                      .join(" | ")}`
                  : ""}
                {companyWebsite ? ` · ${companyWebsite}` : ""}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
