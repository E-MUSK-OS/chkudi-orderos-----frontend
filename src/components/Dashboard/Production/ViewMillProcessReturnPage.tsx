"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Plane, Printer, Share2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import { downloadDocumentPdf } from "@/lib/downloadDocumentPdf";
import {
  millProcessReturnService,
  type MillProcessReturnRecord,
} from "./services/millProcessReturn.service";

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

function fmtQty(n: number | undefined | null, decimals = 2): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function getInitials(name?: string | null): string {
  const words = String(name || "CO")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] || "CO").slice(0, 2).toUpperCase();
}

export default function ViewMillProcessReturnPage({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<MillProcessReturnRecord | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () =>
    router.push("/dashboard/production/out-side/mill-process/return");

  useEffect(() => {
    let active = true;
    millProcessReturnService
      .getAll()
      .then((res) => {
        if (!active) return;
        setRecord((res.records || []).find((r) => r.id === id) || null);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Mill Process Return.");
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

  const takaRows = useMemo(() => {
    const out: Array<{
      sr: number;
      materialSku: string;
      color: string;
      takaNo: string;
      qty: number;
      unit: string;
    }> = [];
    for (const item of record?.items || []) {
      const takas = Array.isArray(item.takaDetails) ? item.takaDetails : [];
      for (const t of takas) {
        out.push({
          sr: out.length + 1,
          materialSku: t.designSku || item.designMaterial || "-",
          color: "-",
          takaNo: `${t.originalTakaNo || out.length + 1} (Taka)`,
          qty: Number(t.returnQty || 0),
          unit: item.unit || "Mtr",
        });
      }
    }
    return out;
  }, [record]);

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    const clone = printAreaRef.current.cloneNode(true) as HTMLElement;
    clone.classList.remove("rounded-2xl", "shadow-xl", "border", "border-slate-200");
    clone.style.border = "none";
    clone.style.boxShadow = "none";
    clone.style.borderRadius = "0";
    printHtmlInIframe(
      clone.outerHTML,
      record?.mprNo || "Return [ Mill Process ]"
    );
  };

  const handleDownload = () => {
    if (!record) return;
    try {
      downloadDocumentPdf({
        fileName: `${record.mprNo.replace(/\//g, "-")}.pdf`,
        documentTitle: "RETURN [ MILL PROCESS ]",
        docNo: record.mprNo,
        docDate: record.returnDate,
        company,
        partySectionTitle: "Supplier Detail",
        partyName: record.partyName || "-",
        partyAddress: record.partyAddress || "",
        partyGstin: record.partyGst || "",
        partyPhone: record.partyMobile || "",
        metaRows: [
          { label: "Party Challan No.", value: record.partyChallanNo || "-" },
          { label: "Gate Pass No.", value: record.partyGatePassNo || "-" },
          { label: "Prepared By", value: record.preparedBy || "-" },
        ],
        items: (record.items || []).map((it, idx) => ({
          srNo: idx + 1,
          name: it.designMaterial || "-",
          subText: it.processName || "Mill Process",
          qty: Number(it.retQty || 0),
          rate: Number(it.processRate || 0),
          total: Number(it.retQty || 0) * Number(it.processRate || 0),
        })),
        totals: [
          { label: "Total Return Qty", value: Number(record.returnQty || 0), bold: true },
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
          title: record?.mprNo || "Mill Process Return",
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

  const dispatchedFrom =
    String(record?.partyAddress || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(-2)[0] || "-";
  const destination = company?.city || "-";

  return (
    <DashboardLayout title="Return [ Mill Process ]">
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
            Loading return preview...
          </div>
        ) : !record ? (
          <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] py-20 text-center text-xs text-slate-500">
            Mill Process Return not found.
          </div>
        ) : (
          <div className="max-w-[860px] mx-auto">
            <div
              ref={printAreaRef}
              className="bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 p-7 sm:p-9 space-y-5"
            >
              <div className="text-center text-sm font-extrabold tracking-wide uppercase text-slate-900">
                RETURN [ MILL PROCESS ]
              </div>

              {/* Company Header */}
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

                <div className="text-[11px] sm:text-right leading-relaxed text-slate-600 shrink-0">
                  <div>
                    Date.{" "}
                    <span className="font-bold text-slate-900">
                      {fmtDate(record.returnDate)}
                    </span>
                  </div>
                  <div>
                    No.{" "}
                    <span className="font-bold text-slate-900">{record.mprNo}</span>
                  </div>
                </div>
              </div>

              {/* Supplier Detail + Challan / Dispatch Route */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-200 pb-4">
                <div className="text-[11px] leading-relaxed text-slate-700 space-y-0.5 sm:border-r sm:border-slate-200 sm:pr-4">
                  <div className="text-xs font-bold text-slate-900 mb-1">
                    Supplier Detail.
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

                <div className="space-y-3 text-[11px]">
                  <div className="space-y-1.5 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Party Challan No.
                      </span>
                      <span className="font-bold text-slate-900">
                        {record.partyChallanNo || "-"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Gate Pass No.
                      </span>
                      <span className="font-bold text-slate-900">
                        {record.partyGatePassNo || "-"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div>
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Dispatched From.
                      </div>
                      <div className="text-xs font-bold text-slate-900 mt-0.5">
                        {dispatchedFrom}
                      </div>
                    </div>
                    <div className="flex-1 flex items-center gap-2 text-slate-300">
                      <div className="h-px bg-slate-200 flex-1" />
                      <Plane className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <div className="h-px bg-slate-200 flex-1" />
                    </div>
                    <div className="text-right">
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Destination.
                      </div>
                      <div className="text-xs font-bold text-slate-900 mt-0.5">
                        {destination}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Mill Process Return Details */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-900">
                  Mill Process Return Details:
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                        <th className="py-2 px-2.5 text-left w-10">Sr.</th>
                        <th className="py-2 px-2.5 text-left">Design Id / Name.</th>
                        <th className="py-2 px-2.5 text-right">Orderd Qty.</th>
                        <th className="py-2 px-2.5 text-right">Past Return Qty.</th>
                        <th className="py-2 px-2.5 text-right">Rec.Qty.</th>
                        <th className="py-2 px-2.5 text-right">Rec.Weight</th>
                        <th className="py-2 px-2.5 text-right">Process Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(record.items || []).map((it, idx) => (
                        <tr key={it.id || idx}>
                          <td className="py-2 px-2.5 text-slate-600">{idx + 1}</td>
                          <td className="py-2 px-2.5">
                            <div className="font-semibold text-slate-900">
                              {it.designMaterial || "-"}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {it.processName || "Mill Process"}
                            </div>
                          </td>
                          <td className="py-2 px-2.5 text-right tabular-nums">
                            {fmtQty(it.orderQty)}
                          </td>
                          <td className="py-2 px-2.5 text-right tabular-nums">
                            {fmtQty(it.pastRetQty)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-bold tabular-nums">
                            {fmtQty(it.retQty)}
                          </td>
                          <td className="py-2 px-2.5 text-right tabular-nums">
                            {fmtQty(it.conQty, 3)}
                          </td>
                          <td className="py-2 px-2.5 text-right tabular-nums">
                            {it.processRate || 0} ₹
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Taka Details */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-900">Taka Details.</div>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                        <th className="py-2 px-2.5 text-left w-10">Sr.</th>
                        <th className="py-2 px-2.5 text-left">Material SKU.</th>
                        <th className="py-2 px-2.5 text-left">Color.</th>
                        <th className="py-2 px-2.5 text-right">Taka / Packet No.</th>
                        <th className="py-2 px-2.5 text-right">Qty.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {takaRows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-5 text-center text-slate-400">
                            No taka details recorded
                          </td>
                        </tr>
                      ) : (
                        takaRows.map((row) => (
                          <tr key={row.sr}>
                            <td className="py-2 px-2.5 text-slate-600">{row.sr}</td>
                            <td className="py-2 px-2.5 font-medium text-slate-900">
                              {row.materialSku}
                            </td>
                            <td className="py-2 px-2.5 text-slate-700">{row.color}</td>
                            <td className="py-2 px-2.5 text-right text-slate-700">
                              {row.takaNo}
                            </td>
                            <td className="py-2 px-2.5 text-right font-semibold tabular-nums">
                              {fmtQty(row.qty)} {row.unit}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Footer Signatures */}
              <div className="flex items-end justify-between border-t border-slate-200 pt-6 text-[11px]">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Prepared By
                  </div>
                  <div className="font-bold text-slate-900 mt-1">
                    {record.preparedBy || "-"}
                  </div>
                </div>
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

              <div className="text-center text-[10px] text-slate-500 pt-2">
                Thank you for your business!
                {company?.phone ? ` Contact: ${company.phone}` : ""}
                {company?.email ? ` | ${company.email}` : ""}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
