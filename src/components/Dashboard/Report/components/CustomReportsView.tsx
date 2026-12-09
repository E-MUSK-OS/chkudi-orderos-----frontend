"use client";

import React, { useState } from "react";
import { Check, FileSpreadsheet, Menu, X } from "lucide-react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import BalanceReport from "./custom/BalanceReport";
import CollectionReport from "./custom/CollectionReport";
import IndirectExpenseReport from "./custom/IndirectExpenseReport";
import LedgerBookReport from "./custom/LedgerBookReport";

type CustomReportKey =
  | "ledger-book"
  | "account-payable"
  | "account-receivable"
  | "collection"
  | "indirect-expense";

const CUSTOM_REPORT_ITEMS: { key: CustomReportKey; label: string }[] = [
  { key: "ledger-book", label: "Ledger Book" },
  { key: "account-payable", label: "Account Payable" },
  { key: "account-receivable", label: "Account Receivable" },
  { key: "collection", label: "Collection" },
  { key: "indirect-expense", label: "Indirect Expense ( Monthly )" },
];

export default function CustomReportsView() {
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedKey, setSelectedKey] = useState<CustomReportKey | null>(
    "ledger-book"
  );

  const selectedLabel =
    CUSTOM_REPORT_ITEMS.find((it) => it.key === selectedKey)?.label || "";

  const renderReportContent = () => {
    switch (selectedKey) {
      case "ledger-book":
        return <LedgerBookReport />;
      case "account-payable":
      case "account-receivable":
        return <BalanceReport reportKey={selectedKey} />;
      case "collection":
        return <CollectionReport />;
      case "indirect-expense":
        return <IndirectExpenseReport />;
      default:
        return (
          <div className="flex-1 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] grid place-items-center p-10 text-center">
            <p className="text-xs sm:text-sm text-slate-400">
              Select a report from the Reports Menu to view its contents
            </p>
          </div>
        );
    }
  };

  return (
    <DashboardLayout title="Custom Reports">
      <div className="w-full">
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col min-h-[calc(100vh-140px)]">
          {/* Top Header */}
          <div className="px-4 sm:px-6 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-white dark:bg-[#0F1626]">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Custom Reports
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {selectedLabel || "Custom Reports"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen((p) => !p)}
              className="inline-flex w-full md:w-auto items-center justify-center gap-2 h-10 sm:h-11 px-4 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer transition shrink-0 whitespace-nowrap"
            >
              {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>Reports List</span>
            </button>
          </div>

          {/* Body + Attached Right Drawer */}
          <div className="relative flex flex-1 min-h-0 flex-col xl:flex-row overflow-hidden">
            {drawerOpen && (
              <div
                className="xl:hidden absolute inset-0 z-20 bg-black/25 backdrop-blur-[1px] transition-opacity"
                onClick={() => setDrawerOpen(false)}
                aria-hidden="true"
              />
            )}

            <div className="flex-1 min-w-0 flex flex-col p-4 sm:p-5 bg-[#FEFAEE]/20 dark:bg-[#0B0F1A]">
              {renderReportContent()}
            </div>

            {/* Right Reports List Drawer */}
            {drawerOpen && (
              <aside className="bg-white dark:bg-[#0F1626] border-[#E7E0D2] dark:border-white/[0.08] p-4 space-y-3 overflow-y-auto absolute top-0 right-0 bottom-0 z-30 w-72 sm:w-80 border-l shadow-2xl xl:static xl:z-auto xl:w-72 xl:shrink-0 xl:shadow-none">
                <div>
                  <h2 className="text-sm font-bold text-[#0A0E1A] dark:text-white">
                    Reports List
                  </h2>
                </div>

                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/30 dark:bg-[#080B11] p-3 space-y-2">
                  <div className="text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] px-1">
                    Accounts
                  </div>
                  <div className="space-y-1">
                    {CUSTOM_REPORT_ITEMS.map((item) => {
                      const active = selectedKey === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            setSelectedKey(item.key);
                            setDrawerOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs transition cursor-pointer ${
                            active
                              ? "bg-[#FFF9EC] dark:bg-[#E8C16D]/15 text-[#6A4D1D] dark:text-[#E8C16D] font-bold"
                              : "text-slate-600 dark:text-slate-300 hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.04]"
                          }`}
                        >
                          <span
                            className={`grid h-4 w-4 place-items-center rounded border shrink-0 transition ${
                              active
                                ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                                : "border-slate-300 dark:border-white/[0.2] bg-transparent"
                            }`}
                          >
                            {active && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </aside>
            )}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
