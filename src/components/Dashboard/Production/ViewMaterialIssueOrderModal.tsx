"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, Printer, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import { downloadDocumentPdf } from "@/lib/downloadDocumentPdf";
import type { MaterialIssueOrderRecord } from "./services/materialIssueOrder.service";

interface ViewMaterialIssueOrderModalProps {
  open: boolean;
  order: MaterialIssueOrderRecord | null;
  onClose: () => void;
  autoPrint?: boolean;
}

function formatDate(dateVal: unknown): string {
  if (!dateVal) return "-";
  const str = String(dateVal);
  const ymd = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function formatQty(num: number | string | undefined | null): string {
  const n = Number(num || 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, "");
}

function extractColor(it: { materialName?: string; color?: string }): string {
  if (it?.color && String(it.color).trim()) return String(it.color).trim();
  const name = String(it?.materialName || "").trim();
  const idx = name.lastIndexOf("-");
  if (idx !== -1 && idx < name.length - 1) {
    const tail = name.slice(idx + 1).trim();
    if (tail && !/^\d+$/.test(tail)) return tail;
  }
  return "-";
}

export default function ViewMaterialIssueOrderModal({
  open,
  order,
  onClose,
  autoPrint = false,
}: ViewMaterialIssueOrderModalProps) {
  const [company, setCompany] = useState<Company | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);
  const didAutoPrintRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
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
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !autoPrint || !order || didAutoPrintRef.current) return;
    didAutoPrintRef.current = true;
    const timer = setTimeout(() => {
      if (printAreaRef.current) {
        printHtmlInIframe(
          printAreaRef.current.outerHTML,
          `Order [ MIO ] - ${order.miOrderNo || ""}`
        );
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [open, autoPrint, order]);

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

  if (!open || !order) return null;

  const items = Array.isArray(order.items) ? order.items : [];
  const totalOrderQty = items.reduce(
    (sum, it) => sum + Number(it.quantity || 0),
    0
  );
  const contactName = company?.billingContactName || company?.ownerName || "";
  const contactPhone = company?.billingContactNo || company?.phone || "";

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    printHtmlInIframe(
      printAreaRef.current.outerHTML,
      `Order [ MIN ] - ${order.miOrderNo || ""}`
    );
  };

  const handleShare = async () => {
    const text = `ORDER [ MIN ] #${order.miOrderNo} - ${order.partyName || "-"} (Qty: ${totalOrderQty})`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `ORDER [ MIN ] #${order.miOrderNo}`,
          text,
        });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Material Issue Order details copied to clipboard!");
      }
    } catch (_) {}
  };

  const handleDownload = () => {
    downloadDocumentPdf({
      fileName: `material-issue-order-${order.miOrderNo || order.id}.pdf`,
      documentTitle: "ORDER [ MIN ]",
      isChallan: true,
      docNo: order.miOrderNo || "-",
      docDate: order.orderDate || order.createdAt,
      company,
      partySectionTitle: "Party Detail.",
      partyName: order.partyName || "-",
      partyAddress: order.partyAddress || "",
      partyGstin: order.partyGstin || "",
      partyPhone: order.partyMobile || "",
      metaRows: [
        { label: "DEPARTMENT", value: order.department || "-" },
        { label: "REF. NO", value: order.referenceNo || "-" },
      ],
      items: items.map((it, idx) => ({
        srNo: idx + 1,
        name: it.materialName || "-",
        hsn: it.unit || "-",
        qty: Number(it.quantity || 0),
        rate: Number(it.rate || 0),
        total: Number(it.amount || 0),
      })),
      totals: [
        { label: "Total Quantity", value: totalOrderQty, bold: true },
      ],
    });
    toast.success("Material Issue Order PDF downloaded.");
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-[#232529] overflow-y-auto overscroll-contain animate-in fade-in duration-150 py-14 px-3 sm:px-6"
    >
      {/* Floating Top-Right Toolbar */}
      <div className="fixed top-4 right-5 z-50 flex items-center gap-2">
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 shadow-md transition-all cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print</span>
        </button>
        <button
          type="button"
          onClick={handleDownload}
          title="Download PDF"
          className="h-8 w-8 rounded-lg bg-[#3A3D42] hover:bg-[#4A4E54] text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleShare}
          title="Share"
          className="h-8 w-8 rounded-lg bg-[#3A3D42] hover:bg-[#4A4E54] text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          title="Close"
          className="h-8 w-8 rounded-full bg-[#3A3D42] hover:bg-[#4A4E54] text-white flex items-center justify-center shadow-md transition-all cursor-pointer ml-1"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Printable Sheet */}
      <div
        ref={printAreaRef}
        className="print-invoice-sheet mx-auto max-w-[794px] bg-white text-slate-900 rounded-md shadow-xl border border-slate-200 px-7 py-6 text-[12px] leading-relaxed flex flex-col"
      >
        <div className="text-center mb-5">
          <h1 className="text-sm font-bold tracking-wide text-slate-900 uppercase">
            ORDER [ MIN ]
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-start gap-3.5">
            {company?.logoUrl ? (
              <img
                src={company.logoUrl}
                alt={companyName}
                className="w-12 h-12 rounded-lg object-contain border border-slate-200 bg-white shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-slate-900 text-white font-black text-base flex items-center justify-center shrink-0">
                {companyName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="space-y-0.5 text-[11px] text-slate-700">
              <div className="text-sm font-bold text-slate-900 uppercase">
                {companyName}
              </div>
              {companyAddressLines.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
              {(company?.gstNumber || (company as any)?.gstin) && (
                <div className="font-semibold text-slate-900">
                  GSTN. {company?.gstNumber || (company as any)?.gstin}
                </div>
              )}
              {(contactName || contactPhone) && (
                <div className="font-semibold text-slate-900">
                  Contact. {contactName}
                  {contactName && contactPhone ? " | " : ""}
                  {contactPhone ? `No. ${contactPhone}` : ""}
                </div>
              )}
            </div>
          </div>

          <div className="text-right text-[11px] text-slate-700 space-y-0.5 shrink-0">
            <div>Date. {formatDate(order.orderDate)}</div>
            <div className="font-semibold text-slate-900">
              No. {order.miOrderNo}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 border-b border-slate-200 py-4 gap-4">
          <div className="sm:pr-4 sm:border-r border-slate-200 space-y-1 text-[11px] text-slate-700">
            <div className="font-bold text-slate-900 text-xs">Party Detail.</div>
            <div className="font-semibold text-slate-800 uppercase">
              {order.partyName || "-"}
            </div>
            {order.partyAddress && <div>Address. {order.partyAddress}</div>}
            <div>GSTN. {order.partyGstin || "-"}</div>
            {order.partyMobile && <div>Contact. {order.partyMobile}</div>}
          </div>

          <div className="sm:pl-4 flex flex-col justify-start space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                DEPARTMENT
              </span>
              <span className="font-medium text-slate-900">
                {order.department || "-"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                REF. NO
              </span>
              <span className="font-medium text-slate-900">
                {order.referenceNo || "-"}
              </span>
            </div>
            {order.lotNo && (
              <div className="flex items-center justify-between gap-4">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  LOT NO
                </span>
                <span className="font-medium text-slate-900">
                  {order.lotNo}
                  {order.productSku ? ` (${order.productSku})` : ""}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="pt-5 pb-8">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">
            Order Details.
          </div>
          <table className="w-full text-left border-collapse text-[11.5px] font-sans">
            <thead>
 <tr className="bg-slate-100 text-slate-700 font-bold border-y border-slate-200 border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
 <th className="py-2.5 sm:py-3 px-3 w-12 text-left">Sr.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Material Name.</th>
 <th className="py-2.5 sm:py-3 px-3 w-28 text-left">Color.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left w-28">Order Qty.</th>
 <th className="py-2.5 sm:py-3 px-3 w-20 text-left">Unit</th>
 </tr>
 </thead>
            <tbody className="divide-y divide-slate-200 bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
              {items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-2 px-3 text-slate-600 text-left">{idx + 1}</td>
                  <td className="py-2 px-3 font-medium text-slate-900 text-left">
                    {it.materialName}
                  </td>
                  <td className="py-2 px-3 text-slate-700 text-left">
                    {extractColor(it as any)}
                  </td>
                  <td className="py-2 px-3 text-left font-semibold text-slate-900">
                    {formatQty(it.quantity)}
                  </td>
                  <td className="py-2 px-3 text-slate-700 text-left">{it.unit || "Pcs"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-y border-slate-200 font-bold text-slate-900">
                <td className="py-3 sm:py-3.5 px-3 text-left" />
                <td className="py-3 sm:py-3.5 px-3 text-left" colSpan={2}>Total</td>
                <td className="py-3 sm:py-3.5 px-3 text-left">
                  {formatQty(totalOrderQty)}
                </td>
                <td className="py-3 sm:py-3.5 px-3 text-left" />
              </tr>
            </tfoot>
          </table>

          {order.remarks && (
            <div className="mt-4 text-[11px] text-slate-600">
              <span className="font-semibold text-slate-800">Remarks: </span>
              {order.remarks}
            </div>
          )}
        </div>

        <div className="mt-auto pt-8 pb-4 flex justify-end">
          <div className="text-right space-y-1">
            <div className="text-[11px] text-slate-400 italic pb-1 border-b border-slate-200 min-w-[140px] text-center">
              signature
            </div>
            <div className="text-[11px] font-bold text-slate-900 uppercase pt-0.5">
              For {companyName}
            </div>
            <div className="text-[9.5px] font-medium text-slate-400 uppercase tracking-wider">
              AUTHORIZED SIGNATORY
            </div>
          </div>
        </div>

        <div className="print-page-footer border-t border-slate-200 pt-3 text-center text-[10px] text-slate-500">
          <div>
            Thank you for your business! For any inquiries, please contact us at{" "}
            {contactPhone || "8200705348"} or{" "}
            {company?.email || "netuorderos@gmail.com"}.
          </div>
        </div>
      </div>
    </div>
  );
}
