"use client";

import React from "react";
import { Plus, ReceiptText, X } from "lucide-react";
import DownloadDropdown, { DownloadOption } from "@/components/ui/DownloadDropdown";

interface PurchaseInvoiceListHeaderProps {
  onAddNew: () => void;
  onDownloadDetail?: () => void;
  onDownloadAll?: () => void;
  onDownloadSummary?: () => void;
  onDownloadSkuWise?: () => void;
  onDownloadTally?: () => void;
  onCloseInvoice?: () => void;
}

export default function PurchaseInvoiceListHeader({
  onAddNew,
  onDownloadDetail,
  onDownloadAll,
  onDownloadSummary,
  onDownloadSkuWise,
  onDownloadTally,
  onCloseInvoice,
}: PurchaseInvoiceListHeaderProps) {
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
    <section className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
      <div className="flex flex-col gap-3.5 md:grid md:grid-cols-[1fr_auto] md:items-center xl:flex xl:flex-row xl:items-center xl:justify-between">
        {/* Title & Badge */}
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 md:col-start-1 md:row-start-1 xl:flex-1">
          <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <ReceiptText className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
              Purchase Invoice
            </h1>

            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
              Purchase / Finish Goods / Purchase Invoice
            </p>
          </div>
        </div>

        {/* New Invoice Button */}
        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex w-full md:col-start-2 md:row-start-1 xl:order-3 xl:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-3.5 sm:px-5 h-10 xl:h-11 text-xs xl:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus size={18} />
          <span>New Invoice</span>
        </button>

        {/* Download & Close Invoice */}
        {(downloadOptions.length > 0 || onCloseInvoice) && (
          <div
            className={`grid ${
              downloadOptions.length > 0 && onCloseInvoice
                ? "grid-cols-2"
                : "grid-cols-1"
            } gap-2 w-full md:col-span-2 md:row-start-2 md:flex md:items-center md:justify-end xl:col-span-1 xl:row-start-1 xl:order-2 xl:w-auto shrink-0`}
          >
            {downloadOptions.length > 0 && (
              <DownloadDropdown
                options={downloadOptions}
                label="Download"
                className="w-full md:w-auto"
                buttonClassName="w-full md:w-auto justify-center"
              />
            )}

            {onCloseInvoice && (
              <button
                type="button"
                onClick={onCloseInvoice}
                className="inline-flex w-full md:w-auto min-w-0 items-center justify-center gap-1.5 rounded-2xl border border-rose-200 dark:border-rose-900/40 bg-rose-50 dark:bg-rose-950/40 px-3 xl:px-4 h-10 xl:h-11 text-xs xl:text-sm font-bold text-rose-600 dark:text-rose-400 transition-all shadow-xs hover:bg-rose-100 dark:hover:bg-rose-900/60 ring-2 ring-rose-500/20 active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <X size={15} className="shrink-0" />
                <span>Close Invoice</span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
