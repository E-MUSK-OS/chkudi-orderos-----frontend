"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Loader2,
  Pencil,
  Printer,
  Share2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { downloadDocumentPdf } from "@/lib/downloadDocumentPdf";
import {
  PurchaseIndraftRecord,
  purchaseIndraftService,
} from "./services/purchaseIndraft.service";

const LIST_PATH = "/dashboard/purchase/finish-goods/indraft";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function fmtMoney(n: number | undefined): string {
  return `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function PurchaseIndraftViewPage({ id }: { id: string }) {
  const router = useRouter();
  const [record, setRecord] = useState<PurchaseIndraftRecord | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [indraftRes, compRes] = await Promise.allSettled([
        purchaseIndraftService.getAll(),
        companyService.getCompanies({ pageSize: 20 }),
      ]);

      if (indraftRes.status === "fulfilled") {
        const found =
          (indraftRes.value.indrafts || []).find((r) => r.id === id) || null;
        if (!found) toast.error("Indraft record not found.");
        setRecord(found);
      } else {
        toast.error("Failed to load indraft details.");
      }

      if (compRes.status === "fulfilled" && compRes.value?.data?.length) {
        const companies = compRes.value.data;
        const preferred =
          companies.find((c) => c.isDefault && c.status === "ACTIVE") ||
          companies.find((c) => c.isDefault) ||
          companies.find((c) => c.status === "ACTIVE") ||
          companies[0];
        setCompany(preferred || null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleClose = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(LIST_PATH);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handlePrint = () => {
    if (!printAreaRef.current || !record) return;
    printHtmlInIframe(
      printAreaRef.current.outerHTML,
      `Purchase Indraft - ${record.indraftNo || ""}`
    );
  };

  const handleDownloadPdf = () => {
    if (!record) return;
    downloadDocumentPdf({
      fileName: `purchase-indraft-${record.indraftNo || record.id}.pdf`,
      documentTitle: "Indraft [ Purchase Product ]",
      isChallan: true,
      docNo: record.indraftNo || "-",
      docDate: record.indraftDate || record.createdAt,
      company,
      partySectionTitle: "Supplier.",
      partyName: record.partyName || "-",
      partyAddress: record.partyAddress || "",
      partyGstin: record.partyGst || "",
      partyPhone: record.partyMobile || "",
      metaRows: [
        { label: "Party Challan No.", value: record.partyChallanNo || "-" },
        { label: "Status.", value: record.status || "-" },
        { label: "Prepared By.", value: record.preparedBy || "-" },
      ],
      items: (record.items || []).map((it, idx) => ({
        srNo: idx + 1,
        name: it.productSku || "-",
        subText: it.size ? `Size: ${it.size}` : undefined,
        hsn: "-",
        qty: Number(it.receivedQty || 0),
        rate: Number(it.rate || 0),
        total: Number(it.amount || 0),
      })),
      totals: [
        { label: "Sales Qty", value: Number(record.salesQty || 0) },
        { label: "Received Qty", value: Number(record.receivedQty || 0) },
        { label: "Total Amount", value: Number(record.totalAmount || 0), bold: true },
      ],
    });
    toast.success("Purchase Indraft PDF downloaded.");
  };

  const handleShare = async () => {
    if (!record) return;
    const url = window.location.href;
    const text = `Purchase Indraft #${record.indraftNo} - ${record.partyName}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Purchase Indraft #${record.indraftNo}`, text, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Indraft link copied to clipboard!");
      }
    } catch {
      // ignore cancel
    }
  };

  const companyName = company?.companyName || "OrderOS";
  const companyAddress = [
    company?.addressLine1,
    company?.addressLine2,
    company?.city,
    company?.state,
    company?.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <DashboardLayout
      title={record ? `Purchase Indraft - ${record.indraftNo || id}` : "Purchase Indraft"}
    >
      <div className="w-full space-y-3 sm:space-y-4 print:max-w-full print:m-0">
        {/* Top Action Bar */}
        <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-wrap items-center justify-between gap-2.5 print:hidden">
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex items-center gap-2 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F5E6BE] dark:hover:bg-[#131B2E] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            {record && (
              <button
                type="button"
                onClick={() => router.push(`${LIST_PATH}/create?edit=${record.id}`)}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl text-xs font-bold bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] text-[#0A0E1A] dark:text-white border border-[#E7E0D2] dark:border-white/[0.12] transition-all cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              disabled={!record}
              className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl text-xs font-bold bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!record}
              title="Download PDF"
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] text-[#0A0E1A] dark:text-white border border-[#E7E0D2] dark:border-white/[0.12] flex items-center justify-center shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              disabled={!record}
              title="Share"
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] text-[#0A0E1A] dark:text-white border border-[#E7E0D2] dark:border-white/[0.12] flex items-center justify-center shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            </button>
            <button
              type="button"
              onClick={handleClose}
              title="Close"
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-white dark:bg-[#080B11] hover:bg-rose-50 dark:hover:bg-rose-500/10 text-[#0A0E1A] dark:text-white hover:text-rose-600 dark:hover:text-rose-400 border border-[#E7E0D2] dark:border-white/[0.12] flex items-center justify-center shadow-2xs transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet */}
        <div className="flex justify-center items-start">
          {loading ? (
            <div className="w-full max-w-[794px] min-h-[360px] bg-white rounded-md shadow-2xl flex items-center justify-center gap-2 text-sm font-medium text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading Purchase Indraft...</span>
            </div>
          ) : !record ? (
            <div className="w-full max-w-[794px] min-h-[400px] bg-white rounded-md shadow-2xl flex flex-col items-center justify-center gap-3 p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">
                Purchase Indraft not found.
              </p>
              <button
                type="button"
                onClick={() => router.push(LIST_PATH)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
              >
                Back to Purchase Indrafts
              </button>
            </div>
          ) : (
            <div
              ref={printAreaRef}
              className="w-full max-w-[794px] bg-white text-slate-900 rounded-md shadow-2xl border border-slate-200 p-6 sm:p-8 space-y-5 font-sans"
            >
              {/* Company & Document Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-black uppercase tracking-tight text-slate-900">
                    {companyName}
                  </h2>
                  {companyAddress && (
                    <p className="text-[11px] text-slate-600 max-w-sm mt-0.5">
                      {companyAddress}
                    </p>
                  )}
                  {company?.gstNumber && (
                    <p className="text-[11px] font-mono text-slate-700 mt-0.5">
                      GSTIN: {company.gstNumber}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-base font-black uppercase tracking-wide text-slate-900">
                    Purchase Indraft
                  </div>
                  <div className="text-xs font-mono font-bold text-slate-700 mt-0.5">
                    {record.indraftNo}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Date: {fmtDate(record.indraftDate)}
                  </div>
                </div>
              </div>

              {/* Party & Meta Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs border border-slate-200 rounded-lg p-3.5 bg-slate-50/70">
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Supplier.
                  </div>
                  <div className="font-bold text-slate-900">
                    {record.partyName || "-"}
                  </div>
                  {record.partyAddress && (
                    <div className="text-slate-600">{record.partyAddress}</div>
                  )}
                  {record.partyMobile && (
                    <div className="font-mono text-slate-600">
                      Mob: {record.partyMobile}
                    </div>
                  )}
                  {record.partyGst && (
                    <div className="font-mono text-slate-600">
                      GST: {record.partyGst}
                    </div>
                  )}
                </div>

                <div className="space-y-1 sm:text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Document Details
                  </div>
                  <div>
                    <span className="text-slate-500">Party Challan No: </span>
                    <span className="font-mono font-bold">
                      {record.partyChallanNo || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Status: </span>
                    <span className="font-bold">{record.status || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Prepared By: </span>
                    <span className="font-semibold">{record.preparedBy || "-"}</span>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                      <th className="py-2 px-2.5">No.</th>
                      <th className="py-2 px-2.5">Product SKU.</th>
                      <th className="py-2 px-2.5">Size.</th>
                      <th className="py-2 px-2.5 text-right">Receivable Qty.</th>
                      <th className="py-2 px-2.5 text-right">Pending Qty.</th>
                      <th className="py-2 px-2.5 text-right">Received Qty.</th>
                      <th className="py-2 px-2.5 text-right">Rate.</th>
                      <th className="py-2 px-2.5 text-right">Amount.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(record.items || []).map((it, i) => (
                      <tr key={i}>
                        <td className="py-2 px-2.5">{i + 1}</td>
                        <td className="py-2 px-2.5 font-semibold">{it.productSku}</td>
                        <td className="py-2 px-2.5 font-mono">{it.size || "-"}</td>
                        <td className="py-2 px-2.5 text-right tabular-nums">
                          {it.receivableQty}
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums">
                          {it.pendingQty}
                        </td>
                        <td className="py-2 px-2.5 text-right font-bold tabular-nums">
                          {it.receivedQty}
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums">
                          {fmtMoney(it.rate)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-bold tabular-nums">
                          {fmtMoney(it.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Barcodes + Totals */}
              <div className="flex flex-wrap justify-between items-start gap-4 pt-2 border-t border-slate-200 text-xs">
                <div className="space-y-1 max-w-sm">
                  {record.barcodes && record.barcodes.length > 0 && (
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                        Barcodes ({record.barcodes.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {record.barcodes.map((b, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 font-mono text-[10px]"
                          >
                            {b.barcode}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {record.remarks && (
                    <div className="text-slate-600">
                      <span className="font-semibold">Remarks:</span> {record.remarks}
                    </div>
                  )}
                </div>

                <div className="space-y-1 text-right ml-auto">
                  <div>
                    <span className="text-slate-500 mr-3">Total Sales Qty:</span>
                    <span className="font-mono font-bold">{record.salesQty}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 mr-3">Total Received Qty:</span>
                    <span className="font-mono font-bold">{record.receivedQty}</span>
                  </div>
                  <div className="text-sm font-black text-slate-900 pt-1 border-t border-slate-200">
                    <span className="mr-3">Total Amount:</span>
                    <span className="font-mono">{fmtMoney(record.totalAmount)}</span>
                  </div>
                </div>
              </div>

              {/* Signatory */}
              <div className="pt-8 flex justify-between items-end text-[11px] text-slate-500">
                <div>Receiver&apos;s Signature</div>
                <div className="text-right">
                  <div className="font-bold text-slate-800">{companyName}</div>
                  <div>Authorized Signatory</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
