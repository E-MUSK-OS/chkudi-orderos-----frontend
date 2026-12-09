"use client";

import DashboardLayout from "../layout/DashboardLayout";
import StatsCards from "./StatsCards";
import RecentOrders from "./RecentOrders";
import Activity from "./Activity";
import { ShoppingBag, LayoutDashboard } from "lucide-react";

export default function DashboardHome() {
  return (
    <DashboardLayout title="Dashboard">
      <div className="flex flex-col gap-4 sm:gap-6">
        {/* Top Header Card matching responsiveUi.md */}
        <div className="relative shrink-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
          {/* Top subtle luxury glass rim highlight (dark mode) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent hidden dark:block" />

          {/* Subtle radiant ambient mesh glows (dark mode) */}
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#F5C451]/10 blur-3xl hidden dark:block" />
          <div className="pointer-events-none absolute -left-16 -bottom-16 h-56 w-56 rounded-full bg-blue-500/5 blur-3xl hidden dark:block" />

          <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <LayoutDashboard className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Dashboard
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Manage orders, products, customers and revenue from one place.
                </p>
              </div>
            </div>

            <button
              type="button"
              className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>New Order</span>
            </button>
          </div>
        </div>

        {/* Stats */}
        <StatsCards />

        {/* Bottom */}
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
          <RecentOrders />
          <Activity />
        </div>
      </div>
    </DashboardLayout>
  );
}