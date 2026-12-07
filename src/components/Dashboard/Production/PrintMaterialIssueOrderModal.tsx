"use client";

import React, { useEffect, useRef, useState } from "react";
import { Printer, X } from "lucide-react";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import type { Company } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/types/company.types";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import type { MaterialIssueOrderRecord } from "./services/materialIssueOrder.service";

interface PrintMaterialIssueOrderModalProps {
  open: boolean;
  order: MaterialIssueOrderRecord | null;
  onClose: () => void;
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

export default function PrintMaterialIssueOrderModal({
  open,
  order,
  onClose,
}: PrintMaterialIssueOrderModalProps) {
  const [company, setCompany] = useState<Company | null>(null);
  const slipRef = useRef<HTMLDivElement>(null);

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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !order) return null;

  const companyName = (
    company?.legalName ||
    company?.companyName ||
    "ORDEROS COMPANY"
  ).toUpperCase();
  const items = Array.isArray(order.items) ? order.items : [];
  const totalQty = items.reduce((s, it) => s + Number(it.quantity || 0), 0);

  const handlePrint = () => {
    if (!slipRef.current) return;
    printHtmlInIframe(
      slipRef.current.outerHTML,
      `Material Issue Order - ${order.miOrderNo || ""}`
    );
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-150"
    >
      <div className="w-full max-w-[460px] rounded-2xl overflow-hidden shadow-2xl border border-white/[0.08] bg-[#E5E7EB]">
        {/* Dark Modal Header */}
        <div className="bg-[#181B22] px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white leading-tight">
              Material Order Preview
            </h2>
            <p className="text-[11px] text-slate-400 font-mono truncate">
              #{order.miOrderNo} • {items.length} {items.length === 1 ? "item" : "items"} •{" "}
              {formatQty(totalQty)} pcs
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#2A2F3A] hover:bg-[#353B48] text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold cursor-pointer shadow-xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Receipt Body */}
        <div className="p-4 sm:p-5 max-h-[80vh] overflow-y-auto custom-scrollbar flex justify-center">
          <div
            ref={slipRef}
            className="w-full max-w-[380px] print:max-w-none print:w-full print:shadow-none print:px-6 print:py-5 bg-white text-slate-900 px-5 py-6 shadow-sm font-mono text-[11px] leading-relaxed"
          >
            {/* Company Title */}
            <div className="text-center font-bold text-sm tracking-wide text-slate-900 pb-3 border-b border-dashed border-slate-300">
              {companyName}
            </div>

            {/* Order Type & Order No */}
            <div className="flex items-center justify-between gap-2 py-2.5 border-b border-dashed border-slate-300 font-semibold text-[10.5px]">
              <span>MATERIAL ISSUE ORDER</span>
              <span>{order.miOrderNo}</span>
            </div>

            {/* Party & Department + Dates */}
            <div className="py-2.5 border-b border-dashed border-slate-300 space-y-2 text-[10.5px]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-slate-500">Party</div>
                  <div className="font-semibold text-slate-900">
                    {order.partyName || "-"}
                    {order.partyMobile ? ` • ${order.partyMobile}` : ""}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-slate-500">Department</div>
                  <div className="font-semibold text-slate-900">
                    {order.department || "-"}
                  </div>
                </div>
              </div>

              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-slate-500">Date</div>
                  <div className="font-semibold text-slate-900">
                    {formatDate(order.orderDate)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-slate-500">Required Date</div>
                  <div className="font-semibold text-slate-900">
                    {formatDate(order.expReqDate || order.orderDate)}
                  </div>
                </div>
              </div>
            </div>

            {/* Lot No & SKU */}
            <div className="py-2.5 border-b border-dashed border-slate-300 text-[10.5px]">
              <div className="text-slate-500">Lot No &amp; SKU</div>
              <div className="flex items-center justify-between gap-2 font-semibold text-slate-900 mt-0.5">
                <span>{order.lotNo || "-"}</span>
                <span className="truncate">{order.productSku || "-"}</span>
              </div>
            </div>

            {/* Material & Qty Header */}
            <div className="flex items-center justify-between py-2 border-b border-dashed border-slate-300 text-[10.5px] text-slate-500 font-semibold">
              <span>Material</span>
              <span>Qty</span>
            </div>

            {/* Items */}
            <div className="divide-y divide-dotted divide-slate-300">
              {items.map((it, idx) => (
                <div
                  key={idx}
                  className="flex items-start justify-between gap-3 py-2 text-[10.5px]"
                >
                  <span className="font-semibold text-slate-900 break-words flex-1">
                    {it.materialName}
                  </span>
                  <span className="font-bold text-slate-900 whitespace-nowrap shrink-0">
                    {formatQty(it.quantity)} {it.unit || "Pcs"}
                  </span>
                </div>
              ))}
            </div>

            {/* Total QTY */}
            <div className="flex items-center justify-between py-2.5 mt-1 border-t border-b border-dashed border-slate-300 font-bold text-[11px] text-slate-900">
              <span>Total QTY</span>
              <span>{formatQty(totalQty)} Units</span>
            </div>

            {/* Prepared By */}
            <div className="pt-4 text-center text-[10.5px] text-slate-700 space-y-1">
              <div>Prepared by {order.preparedBy || "OrderOS User"}</div>
              <div className="text-slate-400 tracking-widest">----------------</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
