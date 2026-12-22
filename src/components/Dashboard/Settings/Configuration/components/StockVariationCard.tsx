"use client";

import React from "react";
import { SlidersHorizontal } from "lucide-react";

interface Props {
  value: number;
  onChange: (value: number) => void;
}

export default function StockVariationCard({ value, onChange }: Props) {
  const isEnabled = value > 0;

  return (
    <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 shadow-sm transition-all duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pb-3 sm:pb-3.5 border-b border-[#E7E0D2]/70 dark:border-white/[0.06]">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0 shadow-2xs">
            <SlidersHorizontal className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xs sm:text-base font-extrabold text-[#0A0E1A] dark:text-white tracking-tight">
                Stock Count Variation Alert
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 uppercase tracking-wider">
                Inventory Policy
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Notify Admin &amp; Super Admin when counted stock differs from Sheet Current Stock by this amount or more on Stock Count completion.
            </p>
          </div>
        </div>

        <div className="self-start sm:self-center shrink-0">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC]/80 dark:bg-[#1A160E]/80 text-[#0A0E1A] dark:text-white text-[11px] sm:text-xs font-bold shadow-2xs">
            <span
              className={`h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full ${
                isEnabled
                  ? "bg-[#E8C16D] dark:bg-[#F5C451] animate-pulse"
                  : "bg-slate-400"
              }`}
            />
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              Status:
            </span>
            <span className="text-[#B88728] dark:text-[#E8C16D]">
              {isEnabled ? `Active (±${value} units)` : "Disabled (0)"}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 sm:mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 max-w-2xl">
          <label
            htmlFor="client-config-stock-variation"
            className="block text-xs font-bold text-[#0A0E1A] dark:text-white"
          >
            Global Variation Threshold (± units)
          </label>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Example: If Sheet Current Stock is <strong>50</strong> and Variation is{" "}
            <strong>10</strong>, an alert triggers when counted stock is{" "}
            <strong>&le; 40</strong> or <strong>&ge; 60</strong>. Set{" "}
            <strong>0</strong> to disable. Click <strong>Save Permissions</strong> above to apply.
          </p>
        </div>

        <div className="w-full sm:w-44 shrink-0">
          <input
            id="client-config-stock-variation"
            type="number"
            min={0}
            step={1}
            value={value}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === "") {
                onChange(0);
                return;
              }
              const parsed = Math.max(0, Math.floor(Number(raw) || 0));
              onChange(parsed);
            }}
            placeholder="e.g. 10"
            className="h-11 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FFFDF5] dark:bg-[#131926] px-3.5 text-sm font-bold text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
          />
        </div>
      </div>
    </section>
  );
}
