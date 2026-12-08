"use client";

import React from "react";
import { Plus, ReceiptText, X } from "lucide-react";
import DownloadDropdown, { DownloadOption } from "@/components/ui/DownloadDropdown";

interface InvoiceListHeaderProps {
  onAddNew: () => void;
  onDownloadDetail?: () => void;
  onDownloadAll?: () => void;
  onDownloadSummary?: () => void;
  onDownloadSkuWise?: () => void;
  onDownloadTally?: () => void;
  onCloseInvoice?: () => void;
}

export default function InvoiceListHeader({
  onAddNew,
  onDownloadDetail,
  onDownloadAll,
  onDownloadSummary,
  onDownloadSkuWise,
  onDownloadTally,
  onCloseInvoice,
}: InvoiceListHeaderProps) {
  const downloadOptions: DownloadOption[] = [
    ...(onDownloadDetail
      ? [
        {
          id: "detail",
          label: "Download Detail",
          onClick: onDownloadDetail,
        },
      ]
      : []),
    ...(onDownloadAll
      ? [
        {
          id: "all",
          label: "Download",
          onClick: onDownloadAll,
        },
      ]
      : []),
    ...(onDownloadSummary
      ? [
        {
          id: "summary",
          label: "Download Summary",
          onClick: onDownloadSummary,
        },
      ]
      : []),
    ...(onDownloadSkuWise
      ? [
        {
          id: "sku-wise",
          label: "Download SKU Wise",
          onClick: onDownloadSkuWise,
        },
      ]
      : []),
    ...(onDownloadTally
      ? [
        {
          id: "tally",
          label: "Download [Tally]",
          onClick: onDownloadTally,
        },
      ]
      : []),
  ];

  return (
    <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
      <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
        {/* Title & Badge */}
        <div className="flex items-center gap-3 min-w-0 md:flex-1">
          <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-12 md:w-12 xl:h-14 xl:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <ReceiptText className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-5 md:w-5 xl:h-7 xl:w-7" />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-base lg:text-lg xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white md:truncate">
              Sales Invoice
            </h1>

            <p className="text-xs xl:text-sm text-slate-500 dark:text-slate-400 truncate">
              Sales / <span className="text-slate-700 dark:text-slate-300 font-semibold">Sales Invoice</span>
            </p>
          </div>
        </div>

        {/* Action Buttons with Download Dropdown */}
        <div className="flex flex-wrap md:flex-nowrap items-center gap-2 lg:gap-2.5 w-full md:w-auto shrink-0">
          {downloadOptions.length > 0 && (
            <DownloadDropdown
              options={downloadOptions}
              label="Download"
            />
          )}

          {onCloseInvoice && (
            <button
              type="button"
              onClick={onCloseInvoice}
              className="inline-flex flex-1 md:flex-none items-center justify-center gap-1.5 rounded-2xl border border-rose-200 dark:border-rose-900/40 bg-rose-50 dark:bg-rose-950/40 px-3 xl:px-4 h-10 md:h-9 lg:h-10 xl:h-11 text-xs xl:text-sm font-bold text-rose-600 dark:text-rose-400 transition-all shadow-xs hover:bg-rose-100 dark:hover:bg-rose-900/60 ring-2 ring-rose-500/20 active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <X size={15} />
              <span>Close Invoice</span>
            </button>
          )}

          {/* New Invoice Button matching theme */}
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex flex-1 md:flex-none items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] px-3.5 xl:px-5 h-10 md:h-9 lg:h-10 xl:h-11 text-xs xl:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus size={18} />
            <span>New Invoice</span>
          </button>
        </div>
      </div>
    </section>
  );
}
