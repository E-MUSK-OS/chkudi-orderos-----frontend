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
  PreFinishingReturnRecord,
  preFinishingReturnService,
} from "./services/preFinishingReturn.service";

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

export default function ViewPreFinishingReturnModal({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<PreFinishingReturnRecord | null>(null);
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const goBack = () => router.push("/dashboard/production/in-house/pre-finishing/return");

  useEffect(() => {
    let active = true;
    preFinishingReturnService.getAll()
      .then((res) => {
        if (!active) return;
        setRecord((res.returns || []).find((r) => r.id === id) || null);
        setLots(res.lots || []);
      })
      .catch(() => { if (active) toast.error("Failed to load Pre Finishing Return record."); })
      .finally(() => { if (active) setLoading(false); });

    companyService.getCompanies({ pageSize: 20 })
      .then((res) => {
        if (!active || !res?.data?.length) return;
        const companies = res.data;
        const preferred = companies.find((c) => c.isDefault && c.status === "ACTIVE") || companies.find((c) => c.isDefault) || companies.find((c) => c.status === "ACTIVE") || companies[0];
        setCompany(preferred || null);
      }).catch(() => {});

    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") goBack(); };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const companyName = company?.legalName || company?.companyName || "OrderOS Company";
  const primaryLotNo = record?.lotNo || record?.lots?.[0]?.lotNo || "-";
  const primarySku = record?.productSku || record?.lots?.[0]?.productSku || "-";
  const lotMeta = useMemo(() => lots.find((lot) => lot.lotNo === primaryLotNo) || null, [lots, primaryLotNo]);
  const companyAddressLines = useMemo(() => {
    if (!company) return [];
    return [
      company.billingAddress1 || company.addressLine1,
      company.billingAddress2 || company.addressLine2,
      company.billingAddress3 || company.billingArea,
      [company.billingCity || company.city, company.billingState || company.state, company.billingPincode || company.pincode].filter(Boolean).join(", "),
    ].filter((line): line is string => Boolean(line && line.trim()));
  }, [company]);
  const contactName = company?.billingContactName || company?.ownerName || "";
  const contactPhone = company?.billingContactNo || company?.phone || "";
  const companyEmail = company?.email || "";
  const companyWebsite = company?.website || "";
  const documentTitle = "RETURN [ PRE FINISHING ]";

  const sizeBreakdown = useMemo(() => {
    const map = new Map<string, { ret: number; short: number }>();
    for (const b of record?.bundles || []) {
      const sz = (b.size || "Total").trim() || "Total";
      const cur = map.get(sz) || { ret: 0, short: 0 };
      cur.ret += Number(b.returnQty || 0);
      cur.short += Number(b.shortQty || 0);
      map.set(sz, cur);
    }
    const entries = Array.from(map.entries());
    const totalRet = entries.reduce((s, [, v]) => s + v.ret, 0) || Number(record?.returnQty || 0);
    const totalShort = entries.reduce((s, [, v]) => s + v.short, 0) || Number(record?.shortQty || 0);
    return { entries, totalRet, totalShort };
  }, [record]);

  const skuSummaryRows = useMemo(() => {
    const rate = Number(record?.processRate || 0);
    if (record?.lots?.length) {
      return record.lots.map((lot) => {
        const lotBundles = (record.bundles || []).filter((bundle) => bundle.lotNo === lot.lotNo);
        const issueQty = lotBundles.length
          ? lotBundles.reduce((sum, bundle) => sum + (Number(bundle.issuedQty) || 0), 0)
          : Number(lot.qty || 0);
        const receiveQty = lotBundles.length
          ? lotBundles.reduce((sum, bundle) => sum + (Number(bundle.returnQty) || 0), 0)
          : Number(lot.qty || 0);
        const shortQty = lotBundles.length
          ? lotBundles.reduce((sum, bundle) => sum + (Number(bundle.shortQty) || 0), 0)
          : 0;
        return {
          sku: lot.productSku || primarySku,
          issueQty,
          receiveQty,
          shortQty,
          rate,
          amount: receiveQty * rate,
        };
      });
    }
    const issueQty = (record?.bundles || []).reduce((sum, bundle) => sum + (Number(bundle.issuedQty) || 0), 0)
      || Number(record?.returnQty || 0) + Number(record?.shortQty || 0);
    const receiveQty = Number(record?.returnQty || 0);
    const shortQty = Number(record?.shortQty || 0);
    return [{
      sku: primarySku,
      issueQty,
      receiveQty,
      shortQty,
      rate,
      amount: Number(record?.totalAmount || receiveQty * rate),
    }];
  }, [record, primarySku]);

  const handlePrint = () => {
    if (!printAreaRef.current || !record) return;
    printHtmlInIframe(printAreaRef.current.outerHTML, `${documentTitle} - ${record.pfrNo || ""}`);
  };

  const handleShare = async () => {
    if (!record) return;
    const text = `${documentTitle} #${record.pfrNo} - Party: ${record.partyName || "-"} | Lot: ${primaryLotNo} | Received: ${sizeBreakdown.totalRet} | Short: ${sizeBreakdown.totalShort}`;
    try {
      if (navigator.share) { await navigator.share({ title: `${documentTitle} #${record.pfrNo}`, text }); }
      else { await navigator.clipboard.writeText(text); toast.success("Copied to clipboard!"); }
    } catch (_) {}
  };

  const handleDownload = () => {
    if (!record) return;
    downloadDocumentPdf({
      fileName: `pre-finishing-return-${record.pfrNo || record.id}.pdf`,
      documentTitle,
      isChallan: true,
      docNo: record.pfrNo || "-",
      docDate: record.returnDate || record.createdAt,
      company,
      partySectionTitle: "Party Detail.",
      partyName: record.partyName || "-",
      partyAddress: record.partyAddress || "",
      partyGstin: record.partyGstin || "",
      partyPhone: record.partyMobile || "",
      metaRows: [
        { label: "PRODUCT SKU", value: primarySku },
        { label: "LOT NO", value: primaryLotNo },
        { label: "PROCESS RATE", value: String(record.processRate || 0) },
      ],
      items: (record.bundles || []).map((b, idx) => ({
        srNo: idx + 1,
        name: `${b.bundleNo || "-"} (${b.lotNo || primaryLotNo})`,
        hsn: b.size || "-",
        qty: Number(b.returnQty || 0),
        rate: Number(record.processRate || 0),
        total: Number(b.returnQty || 0) * Number(record.processRate || 0),
      })),
      totals: [
        { label: "Total Received", value: sizeBreakdown.totalRet, bold: true },
        { label: "Total Short", value: sizeBreakdown.totalShort, bold: false },
        { label: "Total Amount", value: Number(record.totalAmount || 0), bold: true },
      ],
    });
    toast.success(`${documentTitle} PDF downloaded.`);
  };

  return (
    <DashboardLayout title="View Pre Finishing Return">
      <div className="space-y-4 pb-8 font-sans">
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 flex items-center justify-between gap-3 shadow-sm print:hidden">
          <button type="button" onClick={goBack} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] hover:border-[#E8C16D] text-xs font-semibold text-[#0A0E1A] dark:text-white cursor-pointer">
            <ArrowLeft className="w-3.5 h-3.5" /><span>Back</span>
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handlePrint} disabled={!record} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50">
              <Printer className="w-3.5 h-3.5" /><span>Print</span>
            </button>
            <button type="button" onClick={handleDownload} disabled={!record} className="h-9 w-9 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center cursor-pointer disabled:opacity-50">
              <Download className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={handleShare} disabled={!record} className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] text-[#0A0E1A] dark:text-white flex items-center justify-center cursor-pointer disabled:opacity-50">
              <Share2 className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={goBack} className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-rose-400 text-[#0A0E1A] dark:text-white flex items-center justify-center cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="max-w-[794px] mx-auto bg-white rounded-2xl p-12 text-center text-sm text-slate-500">Loading document...</div>
        ) : !record ? (
          <div className="max-w-[794px] mx-auto bg-white rounded-2xl p-12 text-center text-sm text-slate-500">Pre Finishing Return record not found.</div>
        ) : (
          <div ref={printAreaRef} className="max-w-[900px] mx-auto bg-white text-[#0A0E1A] rounded-2xl shadow-2xl p-7 sm:p-10 print:shadow-none print:rounded-none">
            <h1 className="text-center text-sm sm:text-base font-black tracking-wide uppercase mb-5">{documentTitle}</h1>

            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-300">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[#0A0E1A] text-[#E8C16D] flex items-center justify-center font-black text-base shrink-0 overflow-hidden">
                  {company?.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={company.logoUrl} alt={companyName} className="w-full h-full object-cover" />
                  ) : companyName.slice(0, 2).toUpperCase()}
                </div>
                <div className="text-[11px] leading-relaxed text-slate-600">
                  <div className="text-xs sm:text-sm font-black text-[#0A0E1A] uppercase">{companyName}</div>
                  {companyAddressLines.map((line, index) => <div key={index}>{line}</div>)}
                  {company?.gstNumber && <div className="font-bold text-[#0A0E1A]">GSTN. {company.gstNumber}</div>}
                  {(contactName || contactPhone) && <div className="font-semibold text-[#0A0E1A]">Contact. {[contactName, contactPhone].filter(Boolean).join(" | No. ")}</div>}
                </div>
              </div>
              <div className="text-right text-[11px] leading-relaxed text-slate-600 ml-auto">
                <div>Date. <span className="font-semibold text-[#0A0E1A]">{fmtDate(record.returnDate)}</span></div>
                <div>No. <span className="font-bold text-[#0A0E1A]">{record.pfrNo}</span></div>
                <div className="font-bold text-[#0A0E1A] uppercase mt-0.5">{record.partyName || "-"}</div>
                <div className="font-semibold">{primaryLotNo}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 py-5 border-b border-slate-300 items-center">
              <div className="sm:col-span-2 flex justify-center">
                <div className="w-24 h-24 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden text-slate-400">
                  {lotMeta?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={lotMeta.imageUrl} alt={primarySku} className="w-full h-full object-cover" />
                  ) : <Shirt className="w-10 h-10" />}
                </div>
              </div>

              <div className="sm:col-span-5 text-[11px] space-y-1.5 sm:border-r border-slate-200 sm:pr-3">
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1"><span className="text-slate-500 uppercase">PRODUCT SKU.</span><span className="font-bold text-[#0A0E1A] text-right">{primarySku}</span></div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1"><span className="text-slate-500 uppercase">LOT NO.</span><span className="font-bold text-[#0A0E1A]">{primaryLotNo}</span></div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1"><span className="text-slate-500 uppercase">CATEGORY.</span><span className="font-semibold text-[#0A0E1A]">{lotMeta?.category || "-"}</span></div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1"><span className="text-slate-500 uppercase">COLOR.</span><span className="font-semibold text-[#0A0E1A]">{lotMeta?.color || "-"}</span></div>
              </div>

              <div className="sm:col-span-5 space-y-2 text-[11px]">
                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-center border-collapse">
                    <thead><tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="py-1.5 px-2">Size</th>
                      {sizeBreakdown.entries.map(([size]) => <th key={size} className="py-1.5 px-2 border-l border-slate-200">{size}</th>)}
                      <th className="py-1.5 px-2 border-l border-slate-200">Total</th>
                    </tr></thead>
                    <tbody><tr>
                      <td className="py-1.5 px-2 font-bold text-slate-700">Qty</td>
                      {sizeBreakdown.entries.map(([size, values]) => <td key={size} className="py-1.5 px-2 border-l border-slate-200 font-mono">{fmtQty(values.ret)}</td>)}
                      <td className="py-1.5 px-2 border-l border-slate-200 font-bold font-mono">{fmtQty(sizeBreakdown.totalRet)}</td>
                    </tr></tbody>
                  </table>
                </div>
                <div className="flex justify-between items-center text-[10px] pt-1 border-b border-slate-100 pb-1"><span className="text-slate-500 uppercase">REF. PARTY NAME.</span><span className="font-bold text-[#0A0E1A] uppercase">{lotMeta?.partyName || record.partyName || "-"}</span></div>
                <div className="flex justify-between items-center text-[10px] border-b border-slate-100 pb-1"><span className="text-slate-500 uppercase">REMARKS.</span><span className="font-semibold text-[#0A0E1A]">{record.remarks || ""}</span></div>
              </div>
            </div>

            <div className="py-5 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-y border-slate-200">
                    <th className="py-2 px-3">Product SKU.</th>
                    <th className="py-2 px-3 text-right">Issue Qty.</th>
                    <th className="py-2 px-3 text-right">Receive Qty.</th>
                    <th className="py-2 px-3 text-right">Short Qty.</th>
                    <th className="py-2 px-3 text-right">Rate.</th>
                    <th className="py-2 px-3 text-right">Amount.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {skuSummaryRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 font-medium">{row.sku}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{fmtQty(row.issueQty)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">{fmtQty(row.receiveQty)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{fmtQty(row.shortQty)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{fmtQty(row.rate)} ₹</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">{fmtQty(row.amount)} ₹</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-bold border-t border-slate-200">
                    <td colSpan={2} className="py-2 px-3">Total</td>
                    <td className="py-2 px-3 text-right font-mono text-[#B88728]">{fmtQty(sizeBreakdown.totalRet)}</td>
                    <td className="py-2 px-3 text-right font-mono text-rose-600">{fmtQty(sizeBreakdown.totalShort)}</td>
                    <td />
                    <td className="py-2 px-3 text-right font-mono">{fmtQty(record.totalAmount)} ₹</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="pt-8 mt-6 border-t border-slate-300 flex flex-wrap items-end justify-between gap-5 text-[11px]">
              <div className="min-w-28"><div className="text-[10px] text-slate-400 uppercase">CHECKED BY</div><div className="font-bold text-[#0A0E1A] mt-1">{record.checkedBy || "-"}</div></div>
              <div className="min-w-28"><div className="text-[10px] text-slate-400 uppercase">PREPARED BY</div><div className="font-bold text-[#0A0E1A] mt-1">{record.preparedBy || "-"}</div></div>
              <div className="text-right">
                <div className="text-[10px] text-slate-400 italic mb-2 border-b border-slate-300 w-36 ml-auto pb-0.5">signature</div>
                <div className="font-bold text-[#0A0E1A] uppercase">For {companyName}</div>
                <div className="text-[9px] text-slate-500 uppercase">AUTHORIZED SIGNATORY</div>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 text-[10px] text-slate-500 text-center">
              Thank you for your business!{contactPhone ? ` Contact: ${contactPhone}` : ""}{companyEmail ? ` | ${companyEmail}` : ""}{companyWebsite ? ` | ${companyWebsite}` : ""}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
