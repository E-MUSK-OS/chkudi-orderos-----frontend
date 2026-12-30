"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Download, Loader2, Package, Printer, Share2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { API_BASE_URL } from "@/lib/config";
import { downloadDocumentPdf } from "@/lib/downloadDocumentPdf";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import {
  StitchingWorkerRemunerationRecord,
  stitchingWorkerRemunerationService,
} from "./services/stitchingWorkerRemuneration.service";

type ReportTab = "bundle" | "employee";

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

function fmtMoney(n?: number | null): string {
  const v = Number(n || 0);
  return `₹ ${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtNum(n?: number | null): string {
  const v = Number(n || 0);
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, "");
}

function resolveImageUrl(url?: string | null): string | null {
  const raw = String(url || "").trim();
  if (!raw) return null;
  if (
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("data:") ||
    raw.startsWith("blob:")
  ) {
    return raw;
  }
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "").replace(/\/$/, "");
  return `${origin}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

export default function StitchingWorkerRemunerationViewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;

  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<StitchingWorkerRemunerationRecord | null>(null);
  const [lotMeta, setLotMeta] = useState<{
    lotNo: string;
    productSku: string;
    category: string;
    color: string;
    partyName: string;
    brand: string;
    imageUrl?: string | null;
  } | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [activeTab, setActiveTab] = useState<ReportTab>("bundle");

  const printAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [wrRes, compRes] = await Promise.allSettled([
          stitchingWorkerRemunerationService.getById(id),
          companyService.getCompanies({ pageSize: 20 }),
        ]);
        if (!active) return;

        if (wrRes.status === "fulfilled" && wrRes.value?.record) {
          setRecord(wrRes.value.record);
          setLotMeta(wrRes.value.lotMeta || null);
        } else {
          toast.error("Failed to load remuneration report.");
        }

        if (compRes.status === "fulfilled" && compRes.value?.data?.length) {
          const list = compRes.value.data;
          const preferred =
            list.find((c) => c.isDefault && c.status === "ACTIVE") ||
            list.find((c) => c.isDefault) ||
            list.find((c) => c.status === "ACTIVE") ||
            list[0];
          setCompany(preferred || null);
        }
      } catch (err: any) {
        if (active) toast.error(err?.message || "Failed to load remuneration report.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const handleClose = () => {
    router.push("/dashboard/production/in-house/stitching/worker-remuneration");
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reportData = useMemo(() => {
    if (!record) {
      return {
        processes: [] as { processName: string; rate: number }[],
        bundles: [] as { bundleNo: string; qty: number }[],
        allocations: {} as Record<string, Record<string, { workerName: string; qty: number }[]>>,
        workers: [] as string[],
        workerTotalsByProc: {} as Record<string, Record<string, number>>,
        procSummary: [] as { processName: string; qty: number; rate: number; amt: number }[],
        grandTotal: 0,
      };
    }

    const matrix = record.matrixData;
    let processes: { processName: string; rate: number }[] = [];
    let bundles: { bundleNo: string; qty: number }[] = [];
    let allocations: Record<string, Record<string, { workerName: string; qty: number }[]>> = {};

    if (matrix?.processes?.length) {
      processes = matrix.processes;
      bundles = matrix.bundles || [];
      allocations = matrix.allocations || {};
    } else {
      const procMap = new Map<string, number>();
      const bundleMap = new Map<string, number>();
      const items = Array.isArray(record.items) ? record.items : [];
      for (const it of items as any[]) {
        const pName = String(it?.processName || it?.source || "STITCHING").trim();
        const bNo = String(it?.bundleNo || it?.lotNo || record.lotNo || "B-1").trim();
        const qty = Number(it?.returnedQty || 0);
        const rate = Number(it?.rate || 0);
        const wName = String(it?.workerName || record.partyName || "").trim();
        if (!procMap.has(pName)) procMap.set(pName, rate);
        bundleMap.set(bNo, (bundleMap.get(bNo) || 0) + qty);
        if (!allocations[bNo]) allocations[bNo] = {};
        if (!allocations[bNo][pName]) allocations[bNo][pName] = [];
        allocations[bNo][pName].push({ workerName: wName, qty });
      }
      processes = Array.from(procMap.entries()).map(([processName, rate]) => ({
        processName,
        rate,
      }));
      bundles = Array.from(bundleMap.entries()).map(([bundleNo, qty]) => ({
        bundleNo,
        qty,
      }));
    }

    const workerSet = new Set<string>();
    const workerTotalsByProc: Record<string, Record<string, number>> = {};

    for (const b of bundles) {
      for (const p of processes) {
        const rows = allocations[b.bundleNo]?.[p.processName] || [];
        for (const r of rows) {
          const w = String(r.workerName || "").trim();
          const q = Number(r.qty || 0);
          if (!w || q <= 0) continue;
          workerSet.add(w);
          if (!workerTotalsByProc[w]) workerTotalsByProc[w] = {};
          workerTotalsByProc[w][p.processName] =
            (workerTotalsByProc[w][p.processName] || 0) + q;
        }
      }
    }

    const workers = Array.from(workerSet).sort((a, b) => a.localeCompare(b));

    let grandTotal = 0;
    const procSummary = processes.map((p) => {
      let qty = 0;
      for (const b of bundles) {
        const rows = allocations[b.bundleNo]?.[p.processName] || [];
        for (const r of rows) {
          if (r.workerName) qty += Number(r.qty || 0);
        }
      }
      const amt = Number((qty * Number(p.rate || 0)).toFixed(2));
      grandTotal += amt;
      return { processName: p.processName, qty, rate: Number(p.rate || 0), amt };
    });

    return {
      processes,
      bundles,
      allocations,
      workers,
      workerTotalsByProc,
      procSummary,
      grandTotal: Number(grandTotal.toFixed(2)),
    };
  }, [record]);

  const handlePrint = () => {
    if (!printAreaRef.current || !record) return;
    printHtmlInIframe(
      printAreaRef.current.outerHTML,
      `Remuneration Report - ${record.remunerationNo || ""}`
    );
  };

  const handleDownloadPdf = async () => {
    if (!record) return;
    try {
      const items =
        activeTab === "bundle"
          ? reportData.bundles.map((b, idx) => ({
              srNo: idx + 1,
              name: b.bundleNo,
              qty: b.qty,
              total: reportData.processes.reduce((s, p) => {
                const rows = reportData.allocations[b.bundleNo]?.[p.processName] || [];
                const q = rows.reduce((a, r) => a + (r.workerName ? Number(r.qty || 0) : 0), 0);
                return s + q * Number(p.rate || 0);
              }, 0),
            }))
          : reportData.workers.map((w, idx) => ({
              srNo: idx + 1,
              name: w,
              qty: reportData.processes.reduce(
                (s, p) => s + Number(reportData.workerTotalsByProc[w]?.[p.processName] || 0),
                0
              ),
              total: reportData.processes.reduce(
                (s, p) =>
                  s +
                  Number(reportData.workerTotalsByProc[w]?.[p.processName] || 0) *
                    Number(p.rate || 0),
                0
              ),
            }));
      await downloadDocumentPdf({
        fileName: `${record.remunerationNo.replace(/\//g, "-")}-${activeTab}.pdf`,
        documentTitle: "REMUNERATION REPORT (STITCHING)",
        docNo: record.remunerationNo,
        docDate: record.entryDate,
        company,
        partySectionTitle: "Lot & Product Details",
        partyName: lotMeta?.partyName || record.partyName || "—",
        metaRows: [
          { label: "Product SKU", value: lotMeta?.productSku || record.productSku || "—" },
          { label: "Lot No.", value: record.lotNo || "—" },
          { label: "Category", value: lotMeta?.category || "—" },
          { label: "Color", value: lotMeta?.color || "—" },
        ],
        items,
        totals: [
          ...reportData.procSummary.map((ps) => ({
            label: `${ps.processName} (${fmtNum(ps.qty)} x ${ps.rate.toFixed(2)})`,
            value: ps.amt,
          })),
          { label: "Total", value: reportData.grandTotal, bold: true },
        ],
      });
    } catch (err: any) {
      toast.error(err?.message || "Failed to download PDF");
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Remuneration Report ${record?.remunerationNo || ""}`,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Link copied to clipboard.");
      }
    } catch {
      // ignore cancel
    }
  };

  const companyName = company?.companyName || "COMPANY NAME";
  const companyInitials = companyName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase() || "")
    .join("");
  const imgSrc = resolveImageUrl(lotMeta?.imageUrl);

  return (
    <DashboardLayout title="Remuneration Report [ Stitching ]">
      <div className="w-full space-y-3 sm:space-y-4 print:max-w-full print:m-0">
        {/* Top Toolbar */}
        <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-wrap items-center justify-between gap-2.5 print:hidden">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center gap-2 h-10 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F5E6BE] dark:hover:bg-[#131B2E] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Back</span>
            </button>

            <div className="inline-flex items-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] p-1">
              <button
                type="button"
                onClick={() => setActiveTab("bundle")}
                className={`h-8 px-3.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "bundle"
                    ? "bg-[#E8C16D] text-[#0A0E1A]"
                    : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                }`}
              >
                Bundle Wise
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("employee")}
                className={`h-8 px-3.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "employee"
                    ? "bg-[#E8C16D] text-[#0A0E1A]"
                    : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                }`}
              >
                Employee Wise
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!record}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-2xl text-xs font-bold bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!record}
              title="Download PDF"
              className="h-10 w-10 rounded-2xl bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] text-[#0A0E1A] dark:text-white border border-[#E7E0D2] dark:border-white/[0.12] flex items-center justify-center shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              disabled={!record}
              title="Share"
              className="h-10 w-10 rounded-2xl bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] text-[#0A0E1A] dark:text-white border border-[#E7E0D2] dark:border-white/[0.12] flex items-center justify-center shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            </button>
            <button
              type="button"
              onClick={handleClose}
              title="Close"
              className="h-10 w-10 rounded-2xl bg-white dark:bg-[#080B11] hover:bg-rose-50 dark:hover:bg-rose-500/10 text-[#0A0E1A] dark:text-white hover:text-rose-600 dark:hover:text-rose-400 border border-[#E7E0D2] dark:border-white/[0.12] flex items-center justify-center shadow-2xs transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Sheet */}
        <div className="flex justify-center items-start">
          {loading ? (
            <div className="w-full max-w-[794px] min-h-[360px] bg-white rounded-md shadow-2xl flex items-center justify-center gap-2 text-sm font-medium text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading Remuneration Report...</span>
            </div>
          ) : !record ? (
            <div className="w-full max-w-[794px] min-h-[360px] bg-white rounded-md shadow-2xl flex flex-col items-center justify-center gap-3 p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">
                Remuneration record not found.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
              >
                Back to List
              </button>
            </div>
          ) : (
            <div
              ref={printAreaRef}
              className="w-full max-w-[794px] bg-white text-slate-900 rounded-md shadow-2xl p-6 sm:p-8 space-y-5 print:shadow-none print:rounded-none"
            >
              {/* Report Title */}
              <div className="text-center text-sm font-extrabold tracking-wide uppercase text-slate-900">
                REMUNERATION REPORT (STITCHING)
              </div>

              {/* Company Header & Doc Meta */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center font-extrabold text-sm shrink-0 overflow-hidden">
                    {company?.logoUrl ? (
                      <img
                        src={resolveImageUrl(company.logoUrl) || ""}
                        alt={companyName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      companyInitials || "CO"
                    )}
                  </div>
                  <div className="text-[11px] leading-snug text-slate-700">
                    <div className="text-sm font-extrabold text-slate-900 uppercase">
                      {companyName}
                    </div>
                    {(company?.addressLine1 || company?.billingAddress1) && (
                      <div>{company.addressLine1 || company.billingAddress1}</div>
                    )}
                    {company?.addressLine2 && <div>{company.addressLine2}</div>}
                    {(company?.city || company?.state || company?.pincode) && (
                      <div>
                        {[company.city, company.state, company.pincode]
                          .filter(Boolean)
                          .join(", ")}
                      </div>
                    )}
                    {company?.gstNumber && (
                      <div className="font-bold text-slate-900 mt-0.5">
                        GSTIN. {company.gstNumber}
                      </div>
                    )}
                    {(company?.phone || company?.ownerName || company?.billingContactName) && (
                      <div>
                        Contact.{" "}
                        {[
                          company.ownerName || company.billingContactName,
                          company.phone ? `No. ${company.phone}` : "",
                        ]
                          .filter(Boolean)
                          .join(" | ")}
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-right text-[11px] text-slate-700 leading-relaxed">
                  <div>
                    <span className="text-slate-500">Date.</span>{" "}
                    <span className="font-bold text-slate-900">{fmtDate(record.entryDate)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">No.</span>{" "}
                    <span className="font-bold text-slate-900">{record.remunerationNo}</span>
                  </div>
                </div>
              </div>

              {/* Product & Lot Info */}
              <div className="flex flex-wrap items-start gap-4 border-b border-slate-200 pb-4 text-[11px]">
                <div className="w-20 h-24 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={lotMeta?.productSku || record.lotNo || ""}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-6 h-6 text-slate-400" />
                  )}
                </div>

                <div className="flex-1 min-w-[200px] space-y-1.5">
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-1">
                    <span className="text-slate-400 uppercase font-semibold">PRODUCT SKU.</span>
                    <span className="font-bold text-slate-900">
                      {lotMeta?.productSku || record.productSku || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-1">
                    <span className="text-slate-400 uppercase font-semibold">LOT NO.</span>
                    <span className="font-bold text-slate-900">{record.lotNo || "—"}</span>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-1">
                    <span className="text-slate-400 uppercase font-semibold">CATEGORY.</span>
                    <span className="font-bold text-slate-900">{lotMeta?.category || "—"}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400 uppercase font-semibold">COLOR.</span>
                    <span className="font-bold text-slate-900">{lotMeta?.color || "—"}</span>
                  </div>
                </div>

                <div className="flex-1 min-w-[180px]">
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-1">
                    <span className="text-slate-400 uppercase font-semibold">REF. PARTY NAME.</span>
                    <span className="font-bold text-slate-900">
                      {lotMeta?.partyName || record.partyName || "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bundle Wise vs Employee Wise Table */}
              {activeTab === "bundle" ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-300 text-[11px]">
                    <thead>
                      <tr className="bg-[#FEFAEE] text-slate-800">
                        <th
                          rowSpan={2}
                          className="border border-slate-300 px-2.5 py-2 text-left font-extrabold uppercase w-20"
                        >
                          BUNDLE
                        </th>
                        {reportData.processes.map((p) => (
                          <th
                            key={p.processName}
                            colSpan={2}
                            className="border border-slate-300 px-2.5 py-1.5 text-center font-extrabold uppercase"
                          >
                            {p.processName}{" "}
                            <span className="font-semibold text-[#6A4D1D] ml-1">
                              RATE: {fmtMoney(p.rate)}
                            </span>
                          </th>
                        ))}
                      </tr>
                      <tr className="bg-[#FEFAEE] text-[#6A4D1D] text-[10px]">
                        {reportData.processes.map((p) => (
                          <React.Fragment key={p.processName}>
                            <th className="border border-slate-300 px-2 py-1 text-left font-bold">
                              WORKER.
                            </th>
                            <th className="border border-slate-300 px-2 py-1 text-right font-bold w-14">
                              QTY.
                            </th>
                          </React.Fragment>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.bundles.map((b) => (
                        <tr key={b.bundleNo}>
                          <td className="border border-slate-300 px-2.5 py-1.5 font-bold text-slate-900">
                            {b.bundleNo}
                          </td>
                          {reportData.processes.map((p) => {
                            const rows = (reportData.allocations[b.bundleNo]?.[p.processName] || []).filter(
                              (r) => r.workerName || Number(r.qty || 0) > 0
                            );
                            const workerText =
                              rows.map((r) => r.workerName).filter(Boolean).join(", ") || "—";
                            const qtySum = rows.reduce(
                              (s, r) => s + (r.workerName ? Number(r.qty || 0) : 0),
                              0
                            );
                            return (
                              <React.Fragment key={p.processName}>
                                <td className="border border-slate-300 px-2 py-1.5 text-slate-800">
                                  {workerText}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-semibold text-slate-900">
                                  {fmtNum(qtySum)}
                                </td>
                              </React.Fragment>
                            );
                          })}
                        </tr>
                      ))}
                      <tr className="bg-slate-100 font-extrabold text-slate-900">
                        <td className="border border-slate-300 px-2.5 py-1.5 uppercase">TOTAL</td>
                        {reportData.procSummary.map((ps) => (
                          <td
                            key={ps.processName}
                            colSpan={2}
                            className="border border-slate-300 px-2 py-1.5 text-right font-mono"
                          >
                            {fmtNum(ps.qty)}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-300 text-[11px]">
                    <thead>
                      <tr className="bg-[#FEFAEE] text-slate-800">
                        <th
                          rowSpan={2}
                          className="border border-slate-300 px-2.5 py-2 text-left font-extrabold uppercase"
                        >
                          WORKER
                        </th>
                        {reportData.processes.map((p) => (
                          <th
                            key={p.processName}
                            className="border border-slate-300 px-2.5 py-1.5 text-center font-extrabold uppercase"
                          >
                            {p.processName}{" "}
                            <span className="font-semibold text-[#6A4D1D] ml-1">
                              RATE: {fmtMoney(p.rate)}
                            </span>
                          </th>
                        ))}
                      </tr>
                      <tr className="bg-[#FEFAEE] text-[#6A4D1D] text-[10px]">
                        {reportData.processes.map((p) => (
                          <th
                            key={p.processName}
                            className="border border-slate-300 px-2 py-1 text-right font-bold"
                          >
                            QTY.
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.workers.length === 0 ? (
                        <tr>
                          <td
                            colSpan={1 + reportData.processes.length}
                            className="border border-slate-300 py-6 text-center text-slate-400"
                          >
                            No worker allocations found.
                          </td>
                        </tr>
                      ) : (
                        reportData.workers.map((w) => (
                          <tr key={w}>
                            <td className="border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-900">
                              {w}
                            </td>
                            {reportData.processes.map((p) => (
                              <td
                                key={p.processName}
                                className="border border-slate-300 px-2.5 py-1.5 text-right font-mono font-semibold text-slate-900"
                              >
                                {fmtNum(reportData.workerTotalsByProc[w]?.[p.processName] || 0)}
                              </td>
                            ))}
                          </tr>
                        ))
                      )}
                      <tr className="bg-slate-100 font-extrabold text-slate-900">
                        <td className="border border-slate-300 px-2.5 py-1.5 uppercase">TOTAL</td>
                        {reportData.procSummary.map((ps) => (
                          <td
                            key={ps.processName}
                            className="border border-slate-300 px-2.5 py-1.5 text-right font-mono"
                          >
                            {fmtNum(ps.qty)}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* Process Cost Breakdown */}
              <div className="flex justify-end pt-2">
                <div className="w-64 space-y-1 text-[11px]">
                  {reportData.procSummary.map((ps) => (
                    <div key={ps.processName} className="flex justify-between text-slate-700">
                      <span>
                        {ps.processName} ({fmtNum(ps.qty)} × {ps.rate.toFixed(2)})
                      </span>
                      <span className="font-mono font-semibold text-slate-900">
                        {fmtMoney(ps.amt)}
                      </span>
                    </div>
                  ))}
                  <div className="border-t border-slate-300 pt-1.5 flex justify-between text-xs font-extrabold text-slate-900">
                    <span>Total</span>
                    <span className="font-mono">{fmtMoney(reportData.grandTotal)}</span>
                  </div>
                </div>
              </div>

              {/* Signature & Footer */}
              <div className="flex items-end justify-between pt-8 text-[11px]">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase">PREPARED BY</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {record.preparedBy || "—"}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] italic text-slate-400 border-b border-slate-200 pb-1 px-4 mb-1">
                    signature
                  </div>
                  <div className="font-bold text-slate-900 uppercase">For {companyName}</div>
                  <div className="text-[10px] text-slate-400 uppercase">AUTHORIZED SIGNATORY</div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 text-center text-[10px] text-slate-500">
                Thank you for your business!
                {company?.phone ? ` For any inquiries, please contact us at ${company.phone}.` : ""}
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
