"use client";

import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { ClipboardList } from "lucide-react";

export default function PreFinishingStatusView() {
  return (
    <DashboardLayout title="Status [ Pre Finishing - In House ]">
      <div className="space-y-4">
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0A0E1A] dark:text-white">
              Status [ Pre Finishing - In House ]
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track lot-wise and party-wise Pre Finishing department status
            </p>
          </div>
        </section>

        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-16 text-center">
          <div className="flex flex-col items-center gap-2 text-slate-400">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#E8C16D] flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium">Pre Finishing Status — Coming Soon</span>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
