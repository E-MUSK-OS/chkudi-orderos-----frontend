"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Printer, Share2, Shirt, X } from "lucide-react";
import { toast } from "sonner";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import { downloadDocumentPdf } from "@/lib/downloadDocumentPdf";
import type { CuttingLotOption } from "./services/cuttingOrder.service";
import {
  CuttingReturnRecord,
  cuttingReturnService,
} from "./services/cuttingReturn.service";

const STITCHING_OPERATIONS = ["KS", "BTK", "Bottom SN", "Bottom OL"];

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

export default function ViewCuttingReturnModal({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<CuttingReturnRecord | null>(null);
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const [viewMode, setViewMode] = useState<"return" | "stitching">("return");
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () => {
    router.push("/dashboard/production/in-house/cutting/return");
  };

  useEffect(() => {
    let active = true;
    cuttingReturnService
      .getAll()
      .then((res) => {
        if (!active) return;
        const found = (res.records || []).find((r) => r.id === id) || null;
        setRecord(found);
        setLots(res.lots || []);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Cutting Return record.");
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

  const primaryLotNo = useMemo(() => {
    if (!record) return "";
    return (
      record.lots?.[0]?.lotNo ||
      String(record.lotNo || "").split(",")[0] ||
      ""
    ).trim();
  }, [record]);

  const primarySku = useMemo(() => {
    if (!record) return "";
    return (
      record.lots?.[0]?.productSku ||
      String(record.productSku || "").split(",")[0] ||
      ""
    ).trim();
  }, [record]);

  const lotMeta = useMemo(() => {
    if (!lots.length) return null;
    return (
      lots.find((l) => l.lotNo === primaryLotNo) ||
      lots.find((l) => l.productSku === primarySku) ||
      null
    );
  }, [lots, primaryLotNo, primarySku]);

  const sizeSummary = useMemo(() => {
    const all = Array.isArray(record?.sizeDetails) ? record!.sizeDetails! : [];
    const nonZero = all.filter((s) => Number(s.receivedQty || 0) > 0);
    const list = nonZero.length > 0 ? nonZero : all;
    const total = list.reduce((sum, s) => sum + Number(s.receivedQty || 0), 0);
    return { list, total: total || Number(record?.returnQty || 0) };
  }, [record]);

  const bundleRows = useMemo(() => {
    if (!record) return [];
    const fromSizes: Array<{ bundleNo: string; qty: number; size: string }> = [];
    if (Array.isArray(record.sizeDetails)) {
      for (const s of record.sizeDetails) {
        if (Array.isArray(s.bundleEntries)) {
          for (const entry of s.bundleEntries) {
            fromSizes.push({
              bundleNo: entry.bundleNo || "-",
              qty: Number(entry.qty || 0),
              size: s.size || "",
            });
          }
        }
      }
    }
    if (fromSizes.length > 0) return fromSizes;
    if (Array.isArray(record.bundles)) {
      return record.bundles.map((b) => ({
        bundleNo: b.bundleNo || "-",
        qty: Number(b.returnQty || b.cutQty || 0),
        size: b.size || "",
      }));
    }
    return [];
  }, [record]);

  const contactName = company?.billingContactName || company?.ownerName || "";
  const contactPhone = company?.billingContactNo || company?.phone || "";
  const companyWebsite =
    (company as any)?.website || (company as any)?.websiteUrl || "";

  const documentTitle =
    viewMode === "stitching" ? "STITCHING DETAIL" : "RETURN [ CUTTING ]";

  const handlePrint = () => {
    if (!printAreaRef.current || !record) return;
    printHtmlInIframe(
      printAreaRef.current.outerHTML,
      `${documentTitle} - ${record.cprNo || ""}`
    );
  };

  const handleShare = async () => {
    if (!record) return;
    const text = `${documentTitle} #${record.cprNo} - Lot: ${primaryLotNo || "-"} | SKU: ${primarySku || "-"} (Qty: ${sizeSummary.total})`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${documentTitle} #${record.cprNo}`,
          text,
        });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Cutting Return details copied to clipboard!");
      }
    } catch (_) {}
  };

  const handleDownload = () => {
    if (!record) return;
    downloadDocumentPdf({
      fileName: `${viewMode === "stitching" ? "stitching-detail" : "cutting-return"}-${record.cprNo || record.id}.pdf`,
      documentTitle,
      isChallan: true,
      docNo: record.cprNo || "-",
      docDate: record.returnDate || record.createdAt,
      company,
      partySectionTitle: "Ref. Party Name.",
      partyName: lotMeta?.partyName || record.partyName || "-",
      partyAddress: record.partyAddress || "",
      partyGstin: record.partyGstin || "",
      partyPhone: record.partyMobile || "",
      metaRows: [
        { label: "PRODUCT SKU", value: primarySku || "-" },
        { label: "LOT NO", value: primaryLotNo || "-" },
        { label: "CATEGORY", value: lotMeta?.category || "-" },
        {
          label: "COLOR",
          value: lotMeta?.color || extractColorFromSku(primarySku),
        },
      ],
      items: bundleRows.map((b, idx) => ({
        srNo: idx + 1,
        name: b.bundleNo,
        hsn: b.size || "-",
        qty: b.qty,
        rate: 0,
        total: b.qty,
      })),
      totals: [
        { label: "Total Quantity", value: sizeSummary.total, bold: true },
      ],
    });
    toast.success(`${documentTitle} PDF downloaded.`);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) goBack();
      }}
      className="fixed inset-0 z-50 bg-[#232529] overflow-y-auto overscroll-contain py-14 px-3 sm:px-6 font-sans"
    >
      {/* Floating top-right action bar */}
      <div className="fixed top-4 right-5 z-50 flex items-center gap-2 print:hidden">
        {record && (
          <button
            type="button"
            onClick={() =>
              setViewMode((prev) =>
                prev === "return" ? "stitching" : "return"
              )
            }
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-md transition-all cursor-pointer ${
              viewMode === "return"
                ? "bg-[#1677FF] hover:bg-[#1668DC] text-white"
                : "bg-[#00A859] hover:bg-[#00944E] text-white"
            }`}
          >
            <span>
              {viewMode === "return"
                ? "Print For Next Process"
                : "Print For Cutting Return"}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={handlePrint}
          disabled={!record}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 shadow-md transition-all cursor-pointer disabled:opacity-50"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print</span>
        </button>

        <button
          type="button"
          onClick={handleDownload}
          disabled={!record}
          title="Download PDF"
          className="h-8 w-8 rounded-lg bg-[#3A3D42] hover:bg-[#4A4E54] text-white flex items-center justify-center shadow-md transition-all cursor-pointer disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={handleShare}
          disabled={!record}
          title="Share"
          className="h-8 w-8 rounded-lg bg-[#3A3D42] hover:bg-[#4A4E54] text-white flex items-center justify-center shadow-md transition-all cursor-pointer disabled:opacity-50"
        >
          <Share2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={goBack}
          title="Close"
          className="h-8 w-8 rounded-full bg-[#3A3D42] hover:bg-[#4A4E54] text-white flex items-center justify-center shadow-md transition-all cursor-pointer ml-1"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {loading ? (
        <div className="mx-auto max-w-[794px] bg-white rounded-md shadow-xl p-16 text-center text-xs text-slate-500">
          Loading Cutting Return document...
        </div>
      ) : !record ? (
        <div className="mx-auto max-w-[794px] bg-white rounded-md shadow-xl p-16 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-700">
            Record not found.
          </div>
          <button
            type="button"
            onClick={goBack}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
          >
            Back to List
          </button>
        </div>
      ) : (
        <div
          ref={printAreaRef}
          className="print-invoice-sheet mx-auto max-w-[794px] bg-white text-slate-900 rounded-md shadow-xl border border-slate-200 px-7 py-6 text-[12px] leading-relaxed flex flex-col min-h-[1040px]"
        >
          {/* Document Title */}
          <div className="text-center mb-4">
            <h1 className="text-sm font-bold tracking-wide text-slate-900 uppercase">
              {documentTitle}
            </h1>
          </div>

          {/* Company Header */}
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
              <div>Date. {fmtDate(record.returnDate)}</div>
              <div className="font-semibold text-slate-900">
                No. {record.cprNo}
              </div>
              {primaryLotNo && (
                <div className="text-slate-600 font-medium">{primaryLotNo}</div>
              )}
            </div>
          </div>

          {/* Product Info + Size Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200 py-4 gap-4 items-start">
            {/* Product Image */}
            <div className="sm:col-span-2 flex justify-center sm:justify-start">
              <div className="w-24 h-28 rounded-xl border border-slate-200 shadow-sm bg-slate-50 overflow-hidden flex items-center justify-center p-1">
                {lotMeta?.imageUrl ? (
                  <img
                    src={lotMeta.imageUrl}
                    alt={primarySku || "Product"}
                    className="w-full h-full object-contain rounded-lg"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-400 text-center px-1">
                    <Shirt className="w-7 h-7 mb-1 text-slate-300" />
                    <span className="text-[9px] font-medium leading-tight break-all">
                      {primarySku || "-"}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Product Details */}
            <div className="sm:col-span-5 space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-slate-100">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  PRODUCT SKU.
                </span>
                <span className="font-semibold text-slate-900 text-right">
                  {primarySku || "-"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-slate-100">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  LOT NO.
                </span>
                <span className="font-semibold text-slate-900 text-right">
                  {primaryLotNo || "-"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-slate-100">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  CATEGORY.
                </span>
                <span className="font-semibold text-slate-900 text-right">
                  {lotMeta?.category || "-"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 pb-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  COLOR.
                </span>
                <span className="font-semibold text-slate-900 text-right">
                  {lotMeta?.color || extractColorFromSku(primarySku)}
                </span>
              </div>
            </div>

            {/* Size-Qty Summary + Ref Party & Remarks */}
            <div className="sm:col-span-5 sm:pl-4 sm:border-l border-slate-200 space-y-3 text-[11px]">
              {sizeSummary.list.length > 0 && (
                <div className="border border-slate-200 rounded-md overflow-hidden">
                  <table className="w-full text-center border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                        <th className="py-1.5 px-2 border-r border-slate-200">
                          Size
                        </th>
                        {sizeSummary.list.map((s) => (
                          <th
                            key={s.size}
                            className="py-1.5 px-2 border-r border-slate-200"
                          >
                            {s.size}
                          </th>
                        ))}
                        <th className="py-1.5 px-2 font-bold text-slate-900">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="text-slate-900">
                        <td className="py-1.5 px-2 bg-slate-50 font-semibold text-slate-600 border-r border-slate-200">
                          Qty
                        </td>
                        {sizeSummary.list.map((s) => (
                          <td
                            key={s.size}
                            className="py-1.5 px-2 border-r border-slate-200 font-medium"
                          >
                            {fmtQty(s.receivedQty)}
                          </td>
                        ))}
                        <td className="py-1.5 px-2 font-bold text-slate-900">
                          {fmtQty(sizeSummary.total)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-slate-100">
                <span className="text-slate-500">Ref. Party Name.</span>
                <span className="font-semibold text-slate-900 uppercase text-right">
                  {lotMeta?.partyName || record.partyName || "-"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-slate-100">
                <span className="text-slate-500">Remarks.</span>
                <span className="text-slate-700 text-right">
                  {record.remarks || ""}
                </span>
              </div>
            </div>
          </div>

          {/* Product SKU & Lot No Bar */}
          <div className="pt-4 pb-2 flex items-center justify-between text-[11.5px] font-bold text-slate-900">
            <span>Product SKU: {primarySku || "-"}</span>
            <span>Lot No: {primaryLotNo || "-"}</span>
          </div>

          {/* Bundle / Stitching Table */}
          <div className="pb-6">
            {viewMode === "return" ? (
              <table className="w-full border-collapse text-[11.5px] border border-slate-200">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold">
                    <th className="py-2 px-3 border border-slate-200 text-center w-16">
                      Sr.
                    </th>
                    <th className="py-2 px-3 border border-slate-200 text-center">
                      Bundle No.
                    </th>
                    <th className="py-2 px-3 border border-slate-200 text-right w-28">
                      Qty(PCS).
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bundleRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="py-6 px-3 border border-slate-200 text-center text-slate-400"
                      >
                        No bundle rows found.
                      </td>
                    </tr>
                  ) : (
                    bundleRows.map((row, idx) => (
                      <tr key={idx} className="break-inside-avoid">
                        <td className="py-1.5 px-3 border border-slate-200 text-center text-slate-700">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-3 border border-slate-200 text-center font-medium text-slate-900">
                          {row.bundleNo}
                        </td>
                        <td className="py-1.5 px-3 border border-slate-200 text-right font-medium text-slate-900">
                          {fmtQty(row.qty)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full border-collapse text-[11.5px] border border-slate-200">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold">
                    <th className="py-2 px-2 border border-slate-200 text-center w-10">
                      Sr.
                    </th>
                    <th className="py-2 px-2 border border-slate-200 text-center w-24">
                      Bundle No.
                    </th>
                    <th className="py-2 px-2 border border-slate-200 text-right w-16">
                      Qty (PCS).
                    </th>
                    <th className="py-2 px-2 border border-slate-200 text-center w-24">
                      Date.
                    </th>
                    {STITCHING_OPERATIONS.map((op) => (
                      <th
                        key={op}
                        className="p-1.5 border border-slate-200 h-24 align-bottom text-left"
                      >
                        <div
                          style={{
                            writingMode: "vertical-rl",
                            transform: "rotate(180deg)",
                          }}
                          className="inline-block whitespace-nowrap text-[11px] font-bold text-slate-700"
                        >
                          {op}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bundleRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4 + STITCHING_OPERATIONS.length}
                        className="py-6 px-3 border border-slate-200 text-center text-slate-400"
                      >
                        No bundle rows found.
                      </td>
                    </tr>
                  ) : (
                    bundleRows.map((row, idx) => (
                      <tr key={idx} className="break-inside-avoid">
                        <td className="py-1.5 px-2 border border-slate-200 text-center text-slate-700">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-2 border border-slate-200 text-center font-medium text-slate-900">
                          {row.bundleNo}
                        </td>
                        <td className="py-1.5 px-2 border border-slate-200 text-right font-medium text-slate-900">
                          {fmtQty(row.qty)}
                        </td>
                        <td className="py-1.5 px-2 border border-slate-200" />
                        {STITCHING_OPERATIONS.map((op) => (
                          <td
                            key={op}
                            className="py-1.5 px-2 border border-slate-200"
                          />
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Prepared By & Signature */}
          <div className="print-bottom-section mt-auto pt-8 pb-4 flex items-end justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-[9.5px] font-medium text-slate-400 uppercase tracking-wider">
                PREPARED BY
              </div>
              <div className="text-[11px] font-bold text-slate-900">
                {record.preparedBy || "-"}
              </div>
            </div>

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

          {/* Bottom Footer */}
          <div className="print-page-footer border-t border-slate-200 pt-3 text-center text-[10px] text-slate-500">
            <div>
              Thank you for your business! For any inquiries, please contact us at{" "}
              {contactPhone || "8200705348"} or{" "}
              {company?.email || "netuorderos@gmail.com"}.
              {companyWebsite ? ` Visit our website: ${companyWebsite}` : ""}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
