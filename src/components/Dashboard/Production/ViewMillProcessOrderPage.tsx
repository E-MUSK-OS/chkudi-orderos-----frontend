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
  millProcessOrderService,
  type MillProcessOrderRecord,
} from "./services/millProcessOrder.service";

type PrintTab = "millOrder" | "print" | "detailPrint";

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

function fmtQty(n: number | undefined | null): string {
  const num = Number(n || 0);
  return Number.isInteger(num)
    ? String(num)
    : num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getInitials(name?: string | null): string {
  const words = String(name || "CO")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] || "CO").slice(0, 2).toUpperCase();
}

export default function ViewMillProcessOrderPage({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<MillProcessOrderRecord | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [tab, setTab] = useState<PrintTab>("millOrder");
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () =>
    router.push("/dashboard/production/out-side/mill-process/order");

  useEffect(() => {
    let active = true;
    millProcessOrderService
      .getAll()
      .then((res) => {
        if (!active) return;
        setRecord((res.records || []).find((r) => r.id === id) || null);
      })
      .catch(() => {
        if (active) toast.error("Failed to load Mill Process Order.");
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

  const stnList = useMemo(
    () =>
      String(record?.orderStns || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [record]
  );

  const detailRows = useMemo(() => {
    const items = record?.items || [];
    return items.map((it, idx) => ({
      no: idx + 1,
      takaNo: it.lotNo || it.stnNo || String(idx + 1),
      qty: Number(it.orderQty || 0),
      unit: it.unit || "Mtr",
    }));
  }, [record]);

  const mid = Math.ceil(detailRows.length / 2);
  const leftRows = detailRows.slice(0, mid);
  const rightRows = detailRows.slice(mid);

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    const clone = printAreaRef.current.cloneNode(true) as HTMLElement;
    clone.classList.remove("rounded-2xl", "shadow-xl", "border", "border-slate-200");
    clone.style.border = "none";
    clone.style.boxShadow = "none";
    clone.style.borderRadius = "0";
    printHtmlInIframe(
      clone.outerHTML,
      record?.orderNo || "Order [ Mill Process ]"
    );
  };

  const handleDownload = () => {
    if (!record) return;
    try {
      downloadDocumentPdf({
        fileName: `${record.orderNo.replace(/\//g, "-")}.pdf`,
        documentTitle: "ORDER [ MILL PROCESS ]",
        docNo: record.orderNo,
        docDate: record.orderDate,
        company,
        partySectionTitle: "Party Details",
        partyName: record.partyName || "-",
        partyAddress: record.partyAddress || "",
        partyGstin: record.partyGst || "",
        partyPhone: record.partyMobile || "",
        metaRows: [
          { label: "Process Name", value: record.millProcess || "-" },
          { label: "Exp. Required Date", value: fmtDate(record.expRequiredDate) },
          { label: "STN No.", value: stnList.join(", ") || "-" },
          { label: "Prepared By", value: record.preparedBy || "-" },
        ],
        items: (record.items || []).map((it, idx) => ({
          srNo: idx + 1,
          name: it.designMaterial || "-",
          subText: `Color: ${it.color || "-"} | Unit: ${it.unit || "-"}`,
          qty: Number(it.orderQty || 0),
          rate: 0,
          total: Number(it.orderQty || 0),
        })),
        totals: [
          { label: "Total Order Qty", value: Number(record.orderQty || 0), bold: true },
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
          title: record?.orderNo || "Mill Process Order",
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

  const partyLine = [
    record?.partyName,
    record?.partyAddress ? `— ${record.partyAddress}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <DashboardLayout title="Order [ Mill Process ]">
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
            Loading order preview...
          </div>
        ) : !record ? (
          <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] py-20 text-center text-xs text-slate-500">
            Mill Process Order not found.
          </div>
        ) : (
          <div className="max-w-[820px] mx-auto space-y-3">
            {/* Mode Tabs: Mill Order | Print | Detail Print */}
            <div className="flex justify-end">
              <div className="inline-flex items-center rounded-xl bg-white p-1 shadow-sm border border-slate-200">
                {(
                  [
                    { key: "millOrder", label: "Mill Order" },
                    { key: "print", label: "Print" },
                    { key: "detailPrint", label: "Detail Print" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      tab === item.key
                        ? "bg-slate-100 text-slate-900 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* White Printable Document */}
            <div
              ref={printAreaRef}
              className="bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 p-7 sm:p-9 space-y-5"
            >
              <div className="text-center text-sm font-extrabold tracking-wide uppercase text-slate-900">
                ORDER [ MILL PROCESS ]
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
                    <span className="font-bold text-slate-900">{record.orderNo}</span>
                  </div>
                </div>
              </div>

              {/* Party Details + Batch Box */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-4 border-b border-slate-200 pb-4">
                <div className="space-y-3">
                  <div className="border-b border-slate-100 pb-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Party Details
                    </div>
                    <div className="text-[11px] font-semibold text-slate-800 mt-1 leading-relaxed">
                      {partyLine || "-"}
                      {record.partyGst ? ` | GSTN: ${record.partyGst}` : ""}
                      {record.partyMobile ? ` | Contact: ${record.partyMobile}` : ""}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-[11px]">
                    <div>
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Process Name
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {record.millProcess || "Mill Process"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Exp. Required Date
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {fmtDate(record.expRequiredDate)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Remark
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {record.remarks || "—"}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sm:border-l sm:border-slate-200 sm:pl-4 flex flex-col items-center justify-center text-center">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    No of Batch.
                  </div>
                  <div className="text-4xl font-black text-slate-900 leading-none my-1">
                    {(record.items || []).length || 1}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {stnList.join(", ") || "—"}
                  </div>
                </div>
              </div>

              {/* Tab 1: Mill Order */}
              {tab === "millOrder" && (
                <div className="space-y-3">
                  {(record.consumptionDetails?.length
                    ? record.consumptionDetails
                    : record.items || []
                  ).map((entry, idx) => {
                    const matchedItem = (record.items || [])[idx];
                    const title =
                      "materialName" in entry
                        ? entry.materialName || entry.designMaterial
                        : entry.designMaterial;
                    const color = entry.color || matchedItem?.color || "-";
                    const design = entry.designMaterial || matchedItem?.designMaterial || "-";
                    const qty = matchedItem?.orderQty ?? record.orderQty ?? 0;
                    const unit = matchedItem?.unit || "Mtr";

                    return (
                      <div
                        key={entry.id || idx}
                        className="rounded-xl bg-[#EEF4FF] border border-[#DCE7FA] p-4 space-y-2"
                      >
                        <div className="text-xs font-bold text-[#1D4ED8]">{title}</div>
                        <div className="grid grid-cols-5 gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          <div>Color</div>
                          <div>Design</div>
                          <div>Batch No.</div>
                          <div>Quantity</div>
                          <div>Count</div>
                        </div>
                        <div className="grid grid-cols-5 gap-2 text-xs font-bold text-slate-900 border-t border-white/80 pt-2">
                          <div>{color}</div>
                          <div className="font-medium text-slate-700">{design}</div>
                          <div>{idx + 1}</div>
                          <div>
                            {fmtQty(qty)} {unit}
                          </div>
                          <div>1 Batch</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tab 2 & 3: Print & Detail Print */}
              {(tab === "print" || tab === "detailPrint") && (
                <div className="space-y-3">
                  {/* Order Details */}
                  <div className="rounded-xl bg-[#EEF4FF] border border-[#DCE7FA] p-4 space-y-2">
                    <div className="text-xs font-bold text-[#1D4ED8]">Order Details</div>
                    <div className="grid grid-cols-3 gap-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <div>Design SKU</div>
                      <div>Order Quantity</div>
                      <div>Color</div>
                    </div>
                    {(record.items || []).map((it, idx) => (
                      <div
                        key={it.id || idx}
                        className="grid grid-cols-3 gap-3 text-xs font-bold text-slate-900 border-t border-white/80 pt-2"
                      >
                        <div>{it.designMaterial || "-"}</div>
                        <div>
                          {fmtQty(it.orderQty)} {it.unit || "Mtr"}
                        </div>
                        <div>{it.color || "-"}</div>
                      </div>
                    ))}
                  </div>

                  {/* Issued Material Details */}
                  <div className="rounded-xl bg-[#EEF4FF] border border-[#DCE7FA] p-4 space-y-2">
                    <div className="text-xs font-bold text-[#1D4ED8]">
                      Issued Material Details
                    </div>
                    <div className="grid grid-cols-4 gap-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <div>Material SKU</div>
                      <div>Color</div>
                      <div>Quantity</div>
                      <div>Count</div>
                    </div>
                    {(record.consumptionDetails?.length
                      ? record.consumptionDetails
                      : record.items || []
                    ).map((entry, idx) => {
                      const matchedItem = (record.items || [])[idx];
                      const matSku =
                        "materialName" in entry
                          ? entry.materialName || entry.designMaterial
                          : entry.designMaterial;
                      return (
                        <div
                          key={entry.id || idx}
                          className="grid grid-cols-4 gap-3 text-xs font-bold text-slate-900 border-t border-white/80 pt-2"
                        >
                          <div>{matSku || "-"}</div>
                          <div>{entry.color || matchedItem?.color || "-"}</div>
                          <div>
                            {fmtQty(matchedItem?.orderQty ?? record.orderQty ?? 0)}{" "}
                            {matchedItem?.unit || "Mtr"}
                          </div>
                          <div>1 Batch</div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Detail Print: 2-Column Taka / Batch Breakdown */}
                  {tab === "detailPrint" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {[leftRows, rightRows].map((list, side) => (
                        <div
                          key={side}
                          className="rounded-xl border border-slate-200 overflow-hidden"
                        >
                          <table className="w-full text-[11px] border-collapse">
                            <thead>
                              <tr className="bg-[#FEFAEE] border-b border-slate-200 text-[#6A4D1D]">
                                <th className="py-1.5 px-2.5 text-left font-bold">#</th>
                                <th className="py-1.5 px-2.5 text-center font-bold">
                                  Taka No.
                                </th>
                                <th className="py-1.5 px-2.5 text-right font-bold">
                                  Qty
                                </th>
                                <th className="py-1.5 px-2.5 text-left font-bold w-12" />
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {list.length === 0 ? (
                                <tr>
                                  <td
                                    colSpan={4}
                                    className="py-4 text-center text-slate-400"
                                  >
                                    —
                                  </td>
                                </tr>
                              ) : (
                                list.map((row) => (
                                  <tr key={`${side}-${row.no}`}>
                                    <td className="py-1.5 px-2.5 text-slate-500">
                                      {row.no}
                                    </td>
                                    <td className="py-1.5 px-2.5 text-center font-medium text-slate-800">
                                      {row.takaNo}
                                    </td>
                                    <td className="py-1.5 px-2.5 text-right font-bold text-[#1D4ED8] tabular-nums">
                                      {fmtQty(row.qty)}
                                    </td>
                                    <td className="py-1.5 px-2 text-slate-500">
                                      {row.unit}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Footer Signatures */}
              <div className="flex items-end justify-between border-t border-slate-200 pt-5 text-[11px]">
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
                  <div className="border-t border-slate-300 pt-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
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
