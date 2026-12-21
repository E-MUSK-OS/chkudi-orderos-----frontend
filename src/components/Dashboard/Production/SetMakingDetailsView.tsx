"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { renderToStaticMarkup } from "react-dom/server";
import { QRCodeSVG } from "qrcode.react";
import JsBarcode from "jsbarcode";
import {
  ArrowLeft,
  CheckCircle2,
  Package,
  Printer,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import {
  setMakingService,
  type SetMakingProductOption,
  type SetMakingRecord,
} from "./services/setMaking.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const STANDARD_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"];

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function generateBarcodeSvg(code: string): string {
  if (typeof document === "undefined") return "";
  try {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    JsBarcode(svg, code || "ORDEROS", {
      format: "CODE128",
      width: 1.8,
      height: 46,
      displayValue: true,
      fontSize: 12,
      margin: 4,
    });
    return svg.outerHTML;
  } catch {
    return "";
  }
}

function formatMfgDate(dateStr?: string): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(d.getTime())) {
    return new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export default function SetMakingDetailsView({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [record, setRecord] = useState<SetMakingRecord | null>(null);
  const [productMeta, setProductMeta] = useState<SetMakingProductOption | null>(null);
  const [company, setCompany] = useState<Company | null>(null);

  const [selectedSizes, setSelectedSizes] = useState<Record<string, boolean>>({});
  const [printCounts, setPrintCounts] = useState<Record<string, number>>({});

  // Label Configuration modal
  const [labelModalOpen, setLabelModalOpen] = useState(false);
  const [savingLabel, setSavingLabel] = useState(false);
  const [labelName, setLabelName] = useState("Amazon Label");
  const [draftMarketplace, setDraftMarketplace] = useState("");
  const [draftLabelName, setDraftLabelName] = useState("Amazon Label");
  const [draftCompanyName, setDraftCompanyName] = useState("");
  const [draftBrandName, setDraftBrandName] = useState("");
  const [labelTitle, setLabelTitle] = useState("");
  const [labelMrp] = useState("2999.00");
  const [labelHsn] = useState("62041200");
  const [labelBarcode, setLabelBarcode] = useState("");
  const [labelAddress, setLabelAddress] = useState("");
  const [labelMfg, setLabelMfg] = useState(formatMfgDate());

  const openLabelConfigModal = () => {
    setDraftMarketplace(record?.marketplace || "");
    setDraftLabelName(labelName || "Amazon Label");
    setDraftCompanyName(record?.companyName || "");
    setDraftBrandName(record?.brand || "");
    setLabelModalOpen(true);
  };

  const handleSaveLabelConfig = async () => {
    if (!record) return;
    setSavingLabel(true);
    try {
      const updated = await setMakingService.update(record.id, {
        marketplace: draftMarketplace.trim() || record.marketplace,
        companyName: draftCompanyName.trim() || record.companyName,
        brand: draftBrandName.trim(),
      });
      setRecord(updated);
      setLabelName(draftLabelName || labelName);
      setLabelModalOpen(false);
      toast.success("Label configuration updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save label configuration.");
    } finally {
      setSavingLabel(false);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [smRes, compRes] = await Promise.all([
        setMakingService.getAll(),
        companyService.getCompanies({ pageSize: 20 }).catch(() => null),
      ]);

      const found = (smRes.records || []).find((r) => r.id === id) || null;
      setRecord(found);

      if (found) {
        const prod =
          (smRes.products || []).find(
            (p) => p.id === found.productId || p.sku === found.productSku
          ) || null;
        setProductMeta(prod);

        const initCounts: Record<string, number> = {};
        const initSelected: Record<string, boolean> = {};
        for (const s of found.sizes || []) {
          initCounts[s.size] = Math.max(0, Number(s.setQty || 0));
          initSelected[s.size] = true;
        }
        setPrintCounts(initCounts);
        setSelectedSizes(initSelected);
        setLabelName(`${found.marketplace || "Amazon"} Label`);
        setLabelTitle(prod?.name || found.productSku);
        setLabelBarcode(found.batchId || found.productSku);
        setLabelMfg(formatMfgDate(found.setDate));
      }

      if (compRes?.data?.length) {
        const companies = compRes.data;
        const preferred =
          companies.find((c) => c.isDefault && c.status === "ACTIVE") ||
          companies.find((c) => c.isDefault) ||
          companies.find((c) => c.status === "ACTIVE") ||
          companies[0];
        setCompany(preferred || null);
        if (preferred) {
          const addr = [
            preferred.billingAddress1 || preferred.addressLine1,
            preferred.billingAddress2 || preferred.addressLine2,
            preferred.billingCity || preferred.city,
            preferred.billingState || preferred.state,
            preferred.billingPincode || preferred.pincode,
          ]
            .filter(Boolean)
            .join(" ");
          setLabelAddress(addr);
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load Set Making details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load set making record on mount.
    void loadData();
  }, [loadData]);

  const activeSizeSet = useMemo(
    () => new Set((record?.sizes || []).map((s) => String(s.size).toUpperCase())),
    [record]
  );

  const allSelected = useMemo(() => {
    if (!record?.sizes?.length) return false;
    return record.sizes.every((s) => Boolean(selectedSizes[s.size]));
  }, [record, selectedSizes]);

  const toggleAllSizes = () => {
    if (!record?.sizes?.length) return;
    const nextVal = !allSelected;
    const map: Record<string, boolean> = {};
    for (const s of record.sizes) map[s.size] = nextVal;
    setSelectedSizes(map);
  };

  const buildAndPrintLabels = (targets: Array<{ size: string; qty: number }>) => {
    if (!record) return;
    const totalLabels = targets.reduce((sum, t) => sum + Math.max(0, Math.floor(t.qty)), 0);
    if (totalLabels <= 0) {
      toast.error("Enter a print quantity greater than 0.");
      return;
    }

    const brandLabel = (record.brand || company?.companyName || "NETU").toUpperCase();
    const pages: string[] = [];

    for (const target of targets) {
      const count = Math.max(0, Math.floor(target.qty));
      if (count <= 0) continue;
      const fullSku = `${record.productSku}-${target.size}`;
      const code = labelBarcode.trim() || fullSku;
      const barcodeSvg = generateBarcodeSvg(code);
      const qrSvg = renderToStaticMarkup(
        <QRCodeSVG value={`${code}|${fullSku}|QTY:1`} size={64} level="M" />
      );
      const titleText = labelTitle.trim() || record.productSku;
      const mrpText = Number(labelMrp || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

      const oneLabel = `
        <div class="label-page">
          <div class="brand-strip"><span>${escapeHtml(brandLabel)}</span></div>
          <div class="label-body">
            <div class="barcode-wrap">${barcodeSvg}</div>
            <div class="info-row">
              <span class="lbl">Title.</span>
              <span class="val title-val">${escapeHtml(titleText)} (${escapeHtml(fullSku)})</span>
            </div>
            <div class="info-row">
              <span class="lbl">SKU. :</span>
              <span class="val sku-val">${escapeHtml(fullSku)}</span>
            </div>
            <div class="bottom-grid">
              <div class="bottom-left">
                <div class="info-row">
                  <span class="lbl">MRP. :</span>
                  <span class="val mrp-val">₹ ${escapeHtml(mrpText)}</span>
                </div>
                <div class="qty-mfg-row">
                  <span><strong>QTY. :</strong> 1</span>
                  <span class="mfg-text"><strong>MFG. :</strong> ${escapeHtml(labelMfg)}</span>
                </div>
                <div class="info-row addr-row">
                  <span class="lbl">Address.</span>
                  <span class="val addr-val">${escapeHtml(labelAddress || "-")}</span>
                </div>
              </div>
              <div class="size-big">${escapeHtml(target.size)}</div>
              <div class="qr-box">${qrSvg}</div>
            </div>
          </div>
        </div>
      `;

      for (let i = 0; i < count; i += 1) {
        pages.push(oneLabel);
      }
    }

    const html = `
      <style>
        @page { size: 100mm 50mm; margin: 0; }
        * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; color: #000; }
        html, body { margin: 0; padding: 0; background: #fff; }
        .label-page {
          width: 100mm;
          height: 50mm;
          padding: 2.5mm 3mm 2.5mm 2mm;
          display: flex;
          align-items: stretch;
          gap: 1.5mm;
          page-break-after: always;
          overflow: hidden;
          background: #fff;
        }
        .label-page:last-child { page-break-after: auto; }
        .brand-strip {
          width: 13mm;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .brand-strip span {
          writing-mode: vertical-rl;
          transform: rotate(180deg);
          font-size: 21px;
          font-weight: 900;
          letter-spacing: 2px;
          color: #163a9b;
          line-height: 1;
        }
        .label-body {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          gap: 1mm;
        }
        .barcode-wrap {
          text-align: center;
          line-height: 0;
          margin-bottom: 0.5mm;
        }
        .barcode-wrap svg {
          width: 78%;
          max-width: 100%;
          height: 13.5mm;
          display: inline-block;
        }
        .info-row {
          display: flex;
          align-items: flex-start;
          gap: 2px;
          font-size: 9px;
          line-height: 1.22;
        }
        .lbl {
          width: 13mm;
          flex-shrink: 0;
          font-weight: 700;
          white-space: nowrap;
        }
        .val { flex: 1; min-width: 0; }
        .title-val {
          font-size: 9px;
          line-height: 1.2;
          display: -webkit-box;
          -webkit-line-clamp: 4;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .sku-val { font-weight: 800; font-size: 9.8px; line-height: 1.15; }
        .mrp-val { font-size: 9.5px; font-weight: 600; }
        .bottom-grid {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 2mm;
          margin-top: 0.5mm;
        }
        .bottom-left {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 1mm;
        }
        .qty-mfg-row {
          display: flex;
          align-items: center;
          gap: 3mm;
          font-size: 9.2px;
          white-space: nowrap;
        }
        .mfg-text { font-weight: 500; }
        .addr-row { font-size: 8px; line-height: 1.18; }
        .addr-val {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .size-big {
          font-size: 23px;
          font-weight: 900;
          line-height: 1;
          letter-spacing: -0.5px;
          padding: 0 1mm;
          flex-shrink: 0;
        }
        .qr-box { flex-shrink: 0; line-height: 0; }
        .qr-box svg { width: 15.5mm; height: 15.5mm; display: block; }
      </style>
      ${pages.join("")}
    `;

    printHtmlInIframe(html, `Labels - ${record.productSku} (${totalLabels})`);
  };

  const handlePrintAll = () => {
    if (!record?.sizes?.length) return;
    const chosen = record.sizes.filter((s) => selectedSizes[s.size]);
    const list = (chosen.length ? chosen : record.sizes).map((s) => ({
      size: s.size,
      qty: Number(printCounts[s.size] ?? s.setQty ?? 0),
    }));
    buildAndPrintLabels(list);
  };

  const handleDelete = async () => {
    if (!record) return;
    setDeleting(true);
    try {
      await setMakingService.remove(record.id);
      toast.success(`Deleted batch ${record.batchId}`);
      setConfirmDeleteOpen(false);
      router.push("/dashboard/production/in-house/finishing/set-making");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete batch.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout title="Set Making Details">
      <div className="space-y-4 font-sans min-w-0 w-full pb-6">
        {/* Top Header Card */}
        <section className={`${panel} p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-10 w-10 sm:h-12 sm:w-12 md:h-14 md:w-14 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Package className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg sm:text-xl md:text-2xl font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Set Making Details
                </h1>
                <p className="truncate text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {record ? `Batch #${record.batchId} · ${record.productSku}` : "View set making batch & print labels"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => router.push("/dashboard/production/in-house/finishing/set-making")}
              className="inline-flex h-10 sm:h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs sm:text-sm font-bold text-[#B88728] transition-all hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>Back to List</span>
            </button>
          </div>
        </section>

        {loading ? (
          <div className={`${panel} p-12 text-center text-sm text-slate-400`}>
            Loading set making details...
          </div>
        ) : !record ? (
          <div className={`${panel} p-12 text-center text-sm text-slate-400`}>
            Set Making batch not found.
          </div>
        ) : (
          <>
            {/* Product Banner Card */}
            <section className={`${panel} overflow-hidden`}>
              <div className="flex flex-wrap items-center gap-3.5 p-4 sm:p-5">
                <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] text-slate-400 dark:border-white/[0.1] dark:bg-[#080B11]">
                  {productMeta?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={productMeta.imageUrl}
                      alt={record.productSku}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Package className="h-6 w-6" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 className="text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white">
                      {record.productSku}
                    </h2>
                    {productMeta?.name && productMeta.name !== record.productSku && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        · {productMeta.name}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                      #{record.batchId}
                    </span>
                    <span>|</span>
                    <span className="font-semibold uppercase text-[#0A0E1A] dark:text-slate-200">
                      {record.companyName || "-"}
                    </span>
                    {productMeta?.category && (
                      <>
                        <span>|</span>
                        <span>{productMeta.category}</span>
                      </>
                    )}
                    <span>|</span>
                    <span>
                      HSN <strong className="text-[#0A0E1A] dark:text-white">{labelHsn}</strong>
                    </span>
                    <span className="ml-1">Sizes</span>
                    <div className="flex flex-wrap items-center gap-1">
                      {STANDARD_SIZES.map((sz) => {
                        const active = activeSizeSet.has(sz);
                        return (
                          <span
                            key={sz}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                              active
                                ? "border-[#E8C16D] bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                                : "border-[#E7E0D2] text-slate-400 dark:border-white/[0.1] dark:text-slate-500"
                            }`}
                          >
                            {sz}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {(record.childProducts || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-[#E7E0D2] bg-[#FAF8F4]/70 px-4 py-2.5 dark:border-white/[0.08] dark:bg-[#080B11]/50">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
                    Child Products
                  </span>
                  {record.childProducts.map((child, idx) => (
                    <span
                      key={`${child}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E0D2] bg-white px-2.5 py-1 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#0F1626] dark:text-white"
                    >
                      <Package className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                      <span>{child}</span>
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* Two-Column Details Area */}
            <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 items-start">
              {/* Left Sidebar */}
              <div className="space-y-4">
                {/* Batch Summary */}
                <section className={`${panel} p-4 space-y-3`}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Batch Summary
                    </span>
                    <span className="text-slate-400">1 target</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                    <span className="font-mono text-xs font-bold text-[#0A0E1A] dark:text-white">
                      {record.batchId}
                    </span>
                  </div>
                </section>

                {/* Label & Print */}
                <section className={`${panel} p-4 space-y-3.5`}>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Label &amp; Print
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Marketplace.</span>
                      <span className="font-bold text-[#0A0E1A] dark:text-white">
                        {record.marketplace || "-"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Label.</span>
                      <span className="font-bold text-[#0A0E1A] dark:text-white">{labelName}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Company.</span>
                      <span className="font-bold text-[#0A0E1A] dark:text-white">
                        {record.companyName || "-"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Brand.</span>
                      <span className="font-bold text-[#0A0E1A] dark:text-white">
                        {record.brand || "-"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E7E0D2] pt-3 dark:border-white/[0.08]">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Ready to print</span>
                    </span>
                    <button
                      type="button"
                      onClick={openLabelConfigModal}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 text-[11px] font-bold text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400 cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handlePrintAll}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0A0E1A] text-xs font-bold text-white hover:bg-[#1e2538] dark:bg-white dark:text-[#0A0E1A] dark:hover:bg-slate-200 cursor-pointer"
                  >
                    <Printer className="h-4 w-4" />
                    <span>Print All Labels</span>
                  </button>
                </section>
              </div>

              {/* Right Main Panel: Set Records */}
              <section className={`${panel} overflow-hidden`}>
                <div className="flex items-center justify-between border-b border-[#E7E0D2] px-4 py-3 dark:border-white/[0.08]">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Set Records
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {(record.sizes || []).length} size{(record.sizes || []).length === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="overflow-x-auto custom-scrollbar">
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#F5E6BE] bg-[#FEFAEE] text-[10px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                        <th className="w-10 px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={toggleAllSizes}
                            className="h-3.5 w-3.5 accent-[#E8C16D] cursor-pointer"
                          />
                        </th>
                        <th className="px-3 py-2.5">Product</th>
                        <th className="w-20 px-3 py-2.5 text-right">Qty</th>
                        <th className="w-28 px-3 py-2.5">Lot No</th>
                        <th className="w-36 px-3 py-2.5">Target Batch</th>
                        <th className="w-32 px-3 py-2.5 text-right">Print</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(record.sizes || []).map((sizeRow) => {
                        const fullyStocked =
                          Number(sizeRow.stockInQty) >= Number(sizeRow.setQty) &&
                          Number(sizeRow.setQty) > 0;
                        return (
                          <React.Fragment key={sizeRow.size}>
                            <tr className="border-b border-slate-100 bg-[#FAF8F4]/70 dark:border-white/[0.06] dark:bg-white/[0.02]">
                              <td className="px-3 py-2.5 text-center">
                                <input
                                  type="checkbox"
                                  checked={Boolean(selectedSizes[sizeRow.size])}
                                  onChange={(e) =>
                                    setSelectedSizes((prev) => ({
                                      ...prev,
                                      [sizeRow.size]: e.target.checked,
                                    }))
                                  }
                                  className="h-3.5 w-3.5 accent-[#E8C16D] cursor-pointer"
                                />
                              </td>
                              <td colSpan={4} className="px-3 py-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="inline-flex min-w-8 items-center justify-center rounded-md border border-[#E7E0D2] bg-white px-2 py-0.5 font-bold text-[#0A0E1A] dark:border-white/[0.15] dark:bg-[#080B11] dark:text-white">
                                    {sizeRow.size}
                                  </span>
                                  <span className="text-slate-500 dark:text-slate-400 font-semibold">
                                    {sizeRow.setQty} sets
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                      fullyStocked
                                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                        : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300"
                                    }`}
                                  >
                                    STOCK IN {sizeRow.stockInQty} |{" "}
                                    {fullyStocked ? "Fully Stock In" : "Pending"}
                                  </span>
                                </div>
                              </td>
                              <td className="px-3 py-2 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={printCounts[sizeRow.size] ?? sizeRow.setQty}
                                    onChange={(e) =>
                                      setPrintCounts((prev) => ({
                                        ...prev,
                                        [sizeRow.size]: Math.max(0, Number(e.target.value) || 0),
                                      }))
                                    }
                                    className="h-7 w-14 rounded-lg border border-[#E7E0D2] bg-white px-2 text-right font-mono text-xs font-semibold outline-none focus:border-[#E8C16D] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      buildAndPrintLabels([
                                        {
                                          size: sizeRow.size,
                                          qty: Number(printCounts[sizeRow.size] ?? sizeRow.setQty),
                                        },
                                      ])
                                    }
                                    title={`Print ${sizeRow.size} labels`}
                                    className="grid h-7 w-7 place-items-center rounded-lg border border-[#E7E0D2] bg-white text-slate-600 hover:border-[#E8C16D] hover:text-[#B88728] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-300 dark:hover:text-[#E8C16D] cursor-pointer"
                                  >
                                    <Printer className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {(record.childProducts || []).map((child, cIdx) => (
                              <tr
                                key={`${sizeRow.size}-${child}-${cIdx}`}
                                className="border-b border-slate-100/70 dark:border-white/[0.04]"
                              >
                                <td />
                                <td className="px-3 py-2.5 pl-6">
                                  <div className="flex items-center gap-2">
                                    <span className="grid h-6 w-6 place-items-center rounded-md border border-[#E7E0D2] bg-[#FAF8F4] text-slate-400 dark:border-white/[0.1] dark:bg-[#080B11]">
                                      <Package className="h-3.5 w-3.5" />
                                    </span>
                                    <span className="font-semibold text-[#0A0E1A] dark:text-white">
                                      {child}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                                  {sizeRow.setQty}
                                </td>
                                <td className="px-3 py-2.5 font-mono text-slate-500 dark:text-slate-400">
                                  —
                                </td>
                                <td className="px-3 py-2.5">
                                  <span className="inline-flex rounded-full border border-[#E7E0D2] bg-[#FAF8F4] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:border-white/[0.1] dark:bg-[#080B11] dark:text-slate-300">
                                    {record.batchId}
                                  </span>
                                </td>
                                <td />
                              </tr>
                            ))}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            {/* Bottom Delete Bar */}
            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-rose-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>{deleting ? "Deleting..." : "Delete"}</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Label Configuration Modal */}
      {labelModalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onMouseDown={() => setLabelModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E7E0D2] bg-white p-6 shadow-2xl dark:border-white/[0.1] dark:bg-[#111520]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center gap-2.5">
              <SlidersHorizontal className="h-4 w-4 text-[#0A0E1A] dark:text-white" />
              <h3 className="text-base font-black tracking-tight text-[#0A0E1A] dark:text-white">
                Label Configuration
              </h3>
            </div>
            <div className="space-y-4 text-xs">
              <label className="block space-y-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">MarketPlace.</span>
                <input
                  value={draftMarketplace}
                  onChange={(e) => setDraftMarketplace(e.target.value)}
                  placeholder="Amazon"
                  className="h-10 w-full rounded-xl border border-[#E7E0D2] bg-white px-3.5 text-sm font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.12] dark:bg-[#181D2A] dark:text-white"
                />
              </label>

              <div className="space-y-1.5">
                <span className="block font-semibold text-slate-600 dark:text-slate-400">Label.</span>
                <ThemeSelectDropdown
                  value={draftLabelName}
                  onChange={setDraftLabelName}
                  options={[
                    { value: "Amazon Label", label: "Amazon Label" },
                    { value: "Flipkart Label", label: "Flipkart Label" },
                    { value: "Myntra Label", label: "Myntra Label" },
                    { value: "Meesho Label", label: "Meesho Label" },
                    { value: "Ajio Label", label: "Ajio Label" },
                    { value: "Custom Label", label: "Custom Label" },
                  ]}
                  usePortal
                  className="w-full"
                  buttonClassName="h-10 sm:h-10 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3.5 text-sm font-medium text-[#0A0E1A] dark:border-white/[0.12] dark:bg-[#181D2A] dark:text-white"
                />
              </div>

              <label className="block space-y-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Company Name.</span>
                <input
                  value={draftCompanyName}
                  onChange={(e) => setDraftCompanyName(e.target.value)}
                  placeholder="Company name"
                  className="h-10 w-full rounded-xl border border-[#E7E0D2] bg-white px-3.5 text-sm font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.12] dark:bg-[#181D2A] dark:text-white"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Brand Name.</span>
                <input
                  value={draftBrandName}
                  onChange={(e) => setDraftBrandName(e.target.value)}
                  placeholder="Brand name"
                  className="h-10 w-full rounded-xl border border-[#E7E0D2] bg-white px-3.5 text-sm font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.12] dark:bg-[#181D2A] dark:text-white"
                />
              </label>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setLabelModalOpen(false)}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-[#E7E0D2] bg-white px-4 text-xs font-bold text-[#0A0E1A] hover:bg-slate-50 dark:border-white/[0.12] dark:bg-transparent dark:text-slate-300 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingLabel}
                onClick={() => void handleSaveLabelConfig()}
                className="inline-flex h-9 items-center justify-center rounded-xl bg-[#E8C16D] px-5 text-xs font-bold text-[#0A0E1A] hover:bg-[#d4af5a] disabled:opacity-60 cursor-pointer"
              >
                {savingLabel ? "Saving..." : "Save & Continue"}
              </button>
            </div>
          </div>
        </div>
      )}
      <DeleteConfirmModal
        open={confirmDeleteOpen}
        title="Delete Set Making Batch"
        itemLabel={record?.batchId}
        loading={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </DashboardLayout>
  );
}
