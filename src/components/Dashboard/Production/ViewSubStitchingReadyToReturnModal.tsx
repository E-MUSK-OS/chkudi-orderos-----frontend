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
  SubStitchingReadyToReturnRecord,
  subStitchingReadyToReturnService,
} from "./services/subStitchingReadyToReturn.service";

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

export default function ViewSubStitchingReadyToReturnModal({
  id,
}: {
  id: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] =
    useState<SubStitchingReadyToReturnRecord | null>(null);
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () => {
    router.push(
      "/dashboard/production/in-house/stitching/sub-stitching/ready-to-return"
    );
  };

  useEffect(() => {
    let active = true;
    subStitchingReadyToReturnService
      .getAll()
      .then((res) => {
        if (!active) return;
        const found = (res.records || []).find((r) => r.id === id) || null;
        setRecord(found);
        setLots(res.lots || []);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Ready To Return record.");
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

  const documentTitle = "READY TO RETURN [ SUB STITCHING ]";

  const handlePrint = () => {
    if (!printAreaRef.current || !record) return;
    printHtmlInIframe(
      printAreaRef.current.outerHTML,
      `${documentTitle} - ${record.srNo || ""}`
    );
  };

  const handleShare = async () => {
    if (!record) return;
    const text = `${documentTitle} #${record.srNo} - Master: ${
      record.masterName || "-"
    } | Worker: ${record.workerName || "-"} | Lot: ${primaryLotNo}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${documentTitle} #${record.srNo}`, text });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Copied to clipboard!");
      }
    } catch (_) {}
  };

  const handleDownload = () => {
    if (!record) return;
    downloadDocumentPdf({
      fileName: `ready-to-return-${record.srNo || record.id}.pdf`,
      documentTitle,
      isChallan: true,
      docNo: record.srNo || "-",
      docDate: record.entryDate || record.createdAt,
      company,
      partySectionTitle: "Master Detail.",
      partyName: record.masterName || "-",
      partyAddress: record.masterAddress || "",
      partyPhone: record.masterMobile || "",
      metaRows: [
        { label: "WORKER", value: record.workerName || "-" },
        { label: "PROCESS", value: record.processName || "Sub Stitching" },
        { label: "TYPE", value: record.recordType || "Return" },
        { label: "LOT NO", value: primaryLotNo },
      ],
      items: (record.bundles || []).map((b, idx) => ({
        srNo: idx + 1,
        name: `${b.bundleNo || "-"} (${b.lotNo || primaryLotNo})`,
        hsn: b.size || "-",
        qty: Number(b.receivedQty || b.issueQty || 0),
        rate: 0,
        total: Number(b.receivedQty || b.issueQty || 0),
      })),
      totals: [
        {
          label: "Issue Qty",
          value: Number(record.issueQty || 0),
          bold: true,
        },
        {
          label: "Received Qty",
          value: Number(record.receivedQty || 0),
          bold: true,
        },
      ],
    });
    toast.success(`${documentTitle} PDF downloaded.`);
  };

  return (
    <DashboardLayout title="View Ready To Return [ Sub Stitching ]">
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
              title="Download PDF"
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              disabled={!record}
              title="Share"
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] flex items-center justify-center cursor-pointer disabled:opacity-50"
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

        {loading ? (
          <div className="max-w-4xl mx-auto rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] py-20 text-center text-xs text-slate-400">
            Loading Ready To Return record...
          </div>
        ) : !record ? (
          <div className="max-w-4xl mx-auto rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] py-20 text-center text-xs text-slate-400">
            Record not found.
          </div>
        ) : (
          <div
            ref={printAreaRef}
            className="max-w-4xl mx-auto rounded-2xl bg-white text-slate-900 shadow-xl border border-slate-200 px-8 py-7 sm:px-10 sm:py-8 space-y-6"
          >
            <h1 className="text-center text-sm font-black tracking-wider uppercase text-slate-900">
              {documentTitle}
            </h1>

            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex items-start gap-3.5">
                <div className="h-12 w-12 rounded-xl bg-slate-900 text-[#E8C16D] font-black text-base grid place-items-center shrink-0">
                  {companyName
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")
                    .toUpperCase()}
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
                      Contact. {contactName}{" "}
                      {contactPhone ? `| No. ${contactPhone}` : ""}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-right text-[11px] leading-relaxed shrink-0">
                <div>
                  <span className="text-slate-400">Date. </span>
                  <span className="font-bold text-slate-800">
                    {fmtDate(record.entryDate || record.createdAt)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">No. </span>
                  <span className="font-bold font-mono text-slate-900">
                    {record.srNo}
                  </span>
                </div>
                <div className="font-bold uppercase text-slate-900 mt-0.5">
                  Master: {record.masterName || "-"}
                </div>
                <div className="font-semibold text-slate-700">
                  Worker: {record.workerName || "-"} ({record.recordType})
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pb-5 border-b border-slate-200 items-center">
              <div className="md:col-span-6 flex items-center gap-4">
                <div className="h-20 w-20 rounded-xl border border-slate-200 bg-slate-50 grid place-items-center shrink-0 overflow-hidden">
                  {lotMeta?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={lotMeta.imageUrl}
                      alt={primarySku}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Shirt className="w-7 h-7 text-slate-300" />
                  )}
                </div>
                <div className="flex-1 divide-y divide-slate-100 text-[11px]">
                  <div className="py-1 flex justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      PRODUCT SKU.
                    </span>
                    <span className="font-bold text-slate-900">
                      {primarySku}
                    </span>
                  </div>
                  <div className="py-1 flex justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      LOT NO.
                    </span>
                    <span className="font-bold font-mono text-slate-900">
                      {primaryLotNo}
                    </span>
                  </div>
                  <div className="py-1 flex justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      PROCESS.
                    </span>
                    <span className="font-bold text-slate-900">
                      {record.processName || "Sub Stitching"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="md:col-span-6 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Issue Qty
                  </div>
                  <div className="text-sm font-black font-mono text-slate-900">
                    {fmtQty(record.issueQty)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Received Qty
                  </div>
                  <div className="text-sm font-black font-mono text-emerald-600">
                    {fmtQty(record.receivedQty)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Short Qty
                  </div>
                  <div className="text-sm font-black font-mono text-rose-600">
                    {fmtQty(record.shortQty)}
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead>
                  <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                    <th className="py-2 px-3 w-12">Sr.</th>
                    <th className="py-2 px-3">Bundle No.</th>
                    <th className="py-2 px-3">Lot No.</th>
                    <th className="py-2 px-3">Size</th>
                    <th className="py-2 px-3 text-right">Issue Qty.</th>
                    <th className="py-2 px-3 text-right">Received Qty.</th>
                    <th className="py-2 px-3 text-right">Short Qty.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(record.bundles || []).map((b, idx) => (
                    <tr key={`${b.bundleNo}-${idx}`}>
                      <td className="py-2 px-3 text-slate-600">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono font-semibold text-slate-800">
                        {b.bundleNo}
                      </td>
                      <td className="py-2 px-3 font-mono">{b.lotNo}</td>
                      <td className="py-2 px-3">{b.size || "-"}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold">
                        {fmtQty(b.issueQty)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-emerald-600">
                        {fmtQty(b.receivedQty)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-rose-600">
                        {fmtQty(b.shortQty)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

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

            {(contactPhone || companyEmail) && (
              <div className="pt-3 border-t border-slate-100 text-center text-[10px] text-slate-500">
                Thank you for your business! Contact:{" "}
                {[contactPhone, companyEmail].filter(Boolean).join(" | ")}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
