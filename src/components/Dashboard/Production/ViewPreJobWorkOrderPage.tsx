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
  preJobWorkOrderService,
  type PreJobWorkOrderRecord,
} from "./services/preJobWorkOrder.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const str = String(val).trim();
  if (/^\d{2}-\d{2}-\d{4}$/.test(str)) return str;
  const ymd = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return `${String(d.getDate()).padStart(2, "0")}-${String(
    d.getMonth() + 1
  ).padStart(2, "0")}-${d.getFullYear()}`;
}

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toFixed(2);
}

function getInitials(name?: string | null): string {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] || "CO").slice(0, 2).toUpperCase();
}

export default function ViewPreJobWorkOrderPage({
  orderId,
}: {
  orderId: string;
}) {
  const router = useRouter();
  const printAreaRef = useRef<HTMLDivElement | null>(null);

  const [record, setRecord] = useState<PreJobWorkOrderRecord | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);

  const goBack = () =>
    router.push("/dashboard/production/out-side/pre-job-work/order");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [data, compRes] = await Promise.all([
          preJobWorkOrderService.getAll(),
          companyService.getCompanies({ pageSize: 20 }).catch(() => null),
        ]);
        if (!active) return;
        const found =
          (data.orders || []).find(
            (o: PreJobWorkOrderRecord) => o.id === orderId
          ) || null;
        setRecord(found);
        const companies = compRes?.data || [];
        const preferred =
          companies.find((c) => c.isDefault && c.status === "ACTIVE") ||
          companies.find((c) => c.isDefault) ||
          companies.find((c) => c.status === "ACTIVE") ||
          companies[0] ||
          null;
        setCompany(preferred);
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Pre Job Work Order"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [orderId]);

  const companyName = company?.companyName || "COMPANY NAME";
  const companyAddress = useMemo(() => {
    if (!company) return "";
    return [
      company.addressLine1,
      company.addressLine2,
      [company.city, company.state, company.pincode]
        .filter(Boolean)
        .join(", "),
    ]
      .filter((s) => Boolean(s && String(s).trim()))
      .join("\n");
  }, [company]);

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    const clone = printAreaRef.current.cloneNode(true) as HTMLElement;
    clone.classList.remove(
      "rounded-2xl",
      "shadow-xl",
      "border",
      "border-slate-200"
    );
    clone.style.border = "none";
    clone.style.boxShadow = "none";
    clone.style.borderRadius = "0";
    printHtmlInIframe(
      clone.outerHTML,
      record?.orderNo || "Order [ Pre Job Work ]"
    );
  };

  const handleDownloadPdf = () => {
    if (!record) return;
    try {
      downloadDocumentPdf({
        fileName: `${record.orderNo.replace(/\//g, "-")}.pdf`,
        documentTitle: "ORDER [ PRE JOB WORK ]",
        docNo: record.orderNo,
        docDate: record.orderDate,
        company,
        partySectionTitle: "Party Detail.",
        partyName: record.partyName || "-",
        partyAddress: record.partyAddress || "",
        partyGstin: record.partyGst || "",
        partyPhone: record.partyMobile || "",
        metaRows: [
          {
            label: "Exp. Required Date",
            value: fmtDate(record.expRequiredDate),
          },
          {
            label: "Process Name",
            value: record.processName || "Pre Job Work",
          },
          { label: "Remark", value: record.remarks || "-" },
        ],
        items: (record.items || []).map((it, idx) => ({
          srNo: idx + 1,
          name: it.designMaterial || "-",
          subText: `Lot: ${it.lotNo || "-"} | Color: ${it.color || "-"} | Unit: ${
            it.unit || "-"
          }`,
          qty: Number(it.orderQty || 0),
          rate: 0,
          total: Number(it.orderQty || 0),
        })),
        totals: [
          {
            label: "Total",
            value: Number(record.totalOrderQty || 0),
            bold: true,
          },
        ],
      });
    } catch {
      toast.error("Failed to download PDF");
    }
  };

  const handleShare = async () => {
    if (!record) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: record.orderNo || "Order [ Pre Job Work ]",
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Link copied to clipboard.");
      }
    } catch {
      // dismissed
    }
  };

  const estimateTotal = useMemo(
    () =>
      (record?.estimates || []).reduce(
        (s, e) => s + Number(e.requiredQty || 0),
        0
      ),
    [record]
  );

  return (
    <DashboardLayout title="Order [ Pre Job Work ]">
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
                onClick={handleDownloadPdf}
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
            Loading order preview...
          </div>
        ) : !record ? (
          <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] py-20 text-center text-xs text-slate-500">
            Pre Job Work Order not found.
          </div>
        ) : (
          <div className="max-w-[820px] mx-auto">
            <div
              ref={printAreaRef}
              className="bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 p-7 sm:p-9 space-y-5"
            >
              <div className="text-center text-sm font-extrabold tracking-wide uppercase text-slate-900">
                ORDER [ PRE JOB WORK ]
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
                      {fmtDate(record.orderDate)}
                    </span>
                  </div>
                  <div>
                    No.{" "}
                    <span className="font-bold text-slate-900">
                      {record.orderNo}
                    </span>
                  </div>
                </div>
              </div>

              {/* Party Detail + Meta */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-200 pb-4 text-[11px]">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-700 mb-1">
                    Party Detail.
                  </div>
                  <div className="font-bold text-slate-900">
                    {record.partyName || "-"}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">
                      Address.
                    </span>{" "}
                    <span className="text-slate-600">
                      {record.partyAddress || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">GSTN.</span>{" "}
                    <span className="text-slate-600">
                      {record.partyGst || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">
                      Contact.
                    </span>{" "}
                    <span className="text-slate-600">
                      {record.partyMobile || "-"}
                    </span>
                  </div>
                </div>

                <div className="sm:border-l sm:border-slate-200 sm:pl-5 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      EXP. REQUIRED DATE
                    </span>
                    <span className="font-semibold text-slate-800">
                      {fmtDate(record.expRequiredDate)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      PROCESS NAME
                    </span>
                    <span className="font-semibold text-slate-800">
                      {record.processName || "-"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      REMARK
                    </span>
                    <span className="font-semibold text-slate-800">
                      {record.remarks || "-"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Order Details Table */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-700">
                  Order Details.
                </div>
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold">
                      <th className="py-2 px-2.5 text-left w-10">Sr.</th>
                      <th className="py-2 px-2.5 text-left">
                        Design Material.
                      </th>
                      <th className="py-2 px-2.5 text-left">Lot No.</th>
                      <th className="py-2 px-2.5 text-left">Color.</th>
                      <th className="py-2 px-2.5 text-right">Order Qty.</th>
                      <th className="py-2 px-2.5 text-left w-16">Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(record.items || []).map((it, idx) => (
                      <tr key={it.id || idx}>
                        <td className="py-2 px-2.5 text-slate-600">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-2.5 font-medium text-slate-900">
                          {it.designMaterial}
                        </td>
                        <td className="py-2 px-2.5 text-slate-700">
                          {it.lotNo || "-"}
                        </td>
                        <td className="py-2 px-2.5 text-slate-700">
                          {it.color || "-"}
                        </td>
                        <td className="py-2 px-2.5 text-right text-slate-800">
                          {Number(it.orderQty || 0)}
                        </td>
                        <td className="py-2 px-2.5 text-slate-700">
                          {it.unit || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-b border-slate-200 font-bold text-slate-900">
                      <td colSpan={4} className="py-2 px-2.5 text-center">
                        Total
                      </td>
                      <td className="py-2 px-2.5 text-right">
                        {fmtQty(record.totalOrderQty)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Estimate Material Details Table */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-700">
                  Estimate Material Details.
                </div>
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold">
                      <th className="py-2 px-2.5 text-left w-10">Sr.</th>
                      <th className="py-2 px-2.5 text-left">Material Name.</th>
                      <th className="py-2 px-2.5 text-right">Required Qty.</th>
                      <th className="py-2 px-2.5 text-right">
                        Party Available Stock
                      </th>
                      <th className="py-2 px-2.5 text-right">Real Stock</th>
                      <th className="py-2 px-2.5 text-right">
                        Available Stock
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(record.estimates || []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-3 px-2.5 text-center text-slate-400"
                        >
                          No estimate records
                        </td>
                      </tr>
                    ) : (
                      (record.estimates || []).map((est, idx) => (
                        <tr key={est.id || idx}>
                          <td className="py-2 px-2.5 text-slate-600">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2.5 font-medium text-slate-900">
                            {est.materialName}
                          </td>
                          <td className="py-2 px-2.5 text-right text-slate-800">
                            {Number(est.requiredQty || 0)}
                          </td>
                          <td className="py-2 px-2.5 text-right text-slate-700">
                            {Number(est.partyAvailableStock || 0)}
                          </td>
                          <td className="py-2 px-2.5 text-right text-slate-700">
                            {Number(est.realStock || 0)}
                          </td>
                          <td className="py-2 px-2.5 text-right text-slate-700">
                            {Number(est.availableStock || 0)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-b border-slate-200 font-bold text-slate-900">
                      <td colSpan={2} className="py-2 px-2.5 text-center">
                        Total
                      </td>
                      <td className="py-2 px-2.5 text-right">
                        {fmtQty(estimateTotal)}
                      </td>
                      <td colSpan={3} />
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Signature */}
              <div className="pt-8 flex justify-end">
                <div className="text-right space-y-1">
                  <div className="text-xs italic text-slate-400 border-b border-slate-200 pb-1 px-6">
                    signature
                  </div>
                  <div className="text-[11px] font-bold text-slate-900 uppercase">
                    For {companyName}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    AUTHORIZED SIGNATORY
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="border-t border-slate-200 pt-3 text-center text-[10px] text-slate-500">
                Thank you for your business!
                {company?.phone || company?.email
                  ? ` For any inquiries, please contact us at ${[
                      company?.phone,
                      company?.email,
                    ]
                      .filter(Boolean)
                      .join(" or ")}.`
                  : ""}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
