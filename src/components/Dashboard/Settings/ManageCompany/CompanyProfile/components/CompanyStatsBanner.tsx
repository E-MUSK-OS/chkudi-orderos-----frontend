"use client";

import React from "react";
import { Building2, CheckCircle2, Clock, MapPin } from "lucide-react";
import { Company } from "../types/company.types";

interface CompanyStatsBannerProps {
  companies: Company[];
}

export default function CompanyStatsBanner({
  companies,
}: CompanyStatsBannerProps) {
  const total = companies.length;
  const activeCount = companies.filter((c) => c.status === "ACTIVE").length;
  const draftCount = companies.filter((c) => c.status === "DRAFT").length;

  const uniqueStates = Array.from(
    new Set(companies.map((c) => c.state || c.stateCode).filter(Boolean))
  ).length;

  const stats = [
    {
      label: "Total Companies",
      value: total,
      subtext: "Registered Profiles",
      badge: "Total",
      hoverBorder: "hover:border-blue-300 dark:hover:border-blue-500/50",
      iconStyle:
        "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200/60 dark:border-blue-900/40",
      badgeClass:
        "border-blue-200 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
      icon: Building2,
    },
    {
      label: "Active Companies",
      value: activeCount,
      subtext: `${total > 0 ? Math.round((activeCount / total) * 100) : 0}% Active Rate`,
      badge: `${total > 0 ? Math.round((activeCount / total) * 100) : 0}% Active`,
      hoverBorder: "hover:border-emerald-300 dark:hover:border-emerald-500/50",
      iconStyle:
        "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-900/40",
      badgeClass:
        "border-emerald-200 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
      icon: CheckCircle2,
    },
    {
      label: "Draft Companies",
      value: draftCount,
      subtext: "Incomplete Drafts",
      badge: "Draft",
      hoverBorder: "hover:border-amber-300 dark:hover:border-amber-500/50",
      iconStyle:
        "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-900/40",
      badgeClass:
        "border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300",
      icon: Clock,
    },
    {
      label: "States Covered",
      value: uniqueStates || 1,
      subtext: "Jurisdiction Zones",
      badge: "Zones",
      hoverBorder: "hover:border-purple-300 dark:hover:border-purple-500/50",
      iconStyle:
        "bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-200/60 dark:border-purple-900/40",
      badgeClass:
        "border-purple-200 dark:border-purple-900/40 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300",
      icon: MapPin,
    },
  ];

  return (
    <section className="grid grid-cols-1 min-[425px]:grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
      {stats.map((stat, i) => {
        const Icon = stat.icon;
        return (
          <article
            key={i}
            className={`rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 md:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)] ${stat.hoverBorder}`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400 truncate">
                {stat.label}
              </p>
              <div
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${stat.iconStyle}`}
              >
                <Icon className="h-4 w-4" />
              </div>
            </div>

            <div className="mt-3 md:mt-4 flex items-end justify-between gap-2">
              <h3 className="text-2xl md:text-[22px] lg:text-[24px] xl:text-[26px] lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                {stat.value}
              </h3>
              <span
                className={`rounded-lg border px-2.5 py-0.5 text-[11px] sm:text-xs font-bold ${stat.badgeClass}`}
              >
                {stat.badge}
              </span>
            </div>

            <p className="mt-1.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              {stat.subtext}
            </p>
          </article>
        );
      })}
    </section>
  );
}
