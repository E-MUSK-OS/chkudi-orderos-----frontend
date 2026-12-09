"use client";

import React from "react";
import { FileSpreadsheet, PackageCheck, IndianRupee, Clock } from "lucide-react";
import { PurchaseChallan } from "../types/purchaseChallan.types";

interface PurchaseChallanStatsProps {
  challans: PurchaseChallan[];
}

export default function PurchaseChallanStats({ challans }: PurchaseChallanStatsProps) {
  const totalChallans = challans.length;
  const totalQuantity = challans.reduce(
    (sum, c) => sum + (Number(c.totalReceivedQty) || 0),
    0
  );
  const totalAmount = challans.reduce(
    (sum, c) => sum + (Number(c.totalAmount) || 0),
    0
  );
  const pendingCount = challans.filter(
    (c) =>
      c.invoiceStatus === "Pending" ||
      c.invoiceStatus === "Not Invoiced" ||
      !c.invoiceStatus
  ).length;

  const cards = [
    {
      title: "Total Challans",
      value: totalChallans,
      badge: "All Notes",
      icon: FileSpreadsheet,
      hoverBorder: "hover:border-blue-300 dark:hover:border-blue-500/50",
      iconStyle:
        "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200/60 dark:border-blue-900/40",
      badgeStyle:
        "border-blue-200 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
    },
    {
      title: "Received Quantity",
      value: totalQuantity.toLocaleString("en-IN"),
      badge: "Units",
      icon: PackageCheck,
      hoverBorder: "hover:border-emerald-300 dark:hover:border-emerald-500/50",
      iconStyle:
        "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-900/40",
      badgeStyle:
        "border-emerald-200 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
    },
    {
      title: "Total Inward Value",
      value: `₹${totalAmount.toLocaleString("en-IN")}`,
      badge: "Turnover",
      icon: IndianRupee,
      hoverBorder: "hover:border-amber-300 dark:hover:border-amber-500/50",
      iconStyle:
        "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-900/40",
      badgeStyle:
        "border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300",
    },
    {
      title: "Pending Invoicing",
      value: pendingCount,
      badge: "Pending",
      icon: Clock,
      hoverBorder: "hover:border-purple-300 dark:hover:border-purple-500/50",
      iconStyle:
        "bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-200/60 dark:border-purple-900/40",
      badgeStyle:
        "border-purple-200 dark:border-purple-900/40 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300",
    },
  ];

  return (
    <div className="grid grid-cols-1 min-[425px]:grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <article
            key={card.title}
            className={`rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 md:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)] ${card.hoverBorder}`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400 truncate">
                {card.title}
              </p>
              <div
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${card.iconStyle}`}
              >
                <Icon className="h-4 w-4" />
              </div>
            </div>

            <div className="mt-3 md:mt-4 flex items-end justify-between gap-2">
              <h3 className="text-2xl md:text-[22px] lg:text-[24px] xl:text-[26px] lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                {card.value}
              </h3>
              <span
                className={`rounded-lg border px-2.5 py-0.5 text-[11px] sm:text-xs font-bold shrink-0 ${card.badgeStyle}`}
              >
                {card.badge}
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
