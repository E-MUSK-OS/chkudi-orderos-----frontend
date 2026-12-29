"use client";

import React from "react";
import type { ReturnAnalysisChartPoint } from "../../services/returnReport.service";

interface ReturnBarChartProps {
  data: ReturnAnalysisChartPoint[];
  emptyMessage?: string;
  verticalLabels?: boolean;
}

const BAR_COLORS = [
  "bg-[#4A89F3] dark:bg-[#4A89F3]",
  "bg-[#F9CA7A] dark:bg-[#F9CA7A]",
  "bg-[#DF4914] dark:bg-[#DF4914]",
  "bg-[#4088A8] dark:bg-[#4088A8]",
  "bg-[#09477E] dark:bg-[#1A65A8]",
  "bg-[#72F038] dark:bg-[#72F038]",
  "bg-[#E0E0E0] dark:bg-[#94A3B8]",
  "bg-[#DC143C] dark:bg-[#E11D48]",
  "bg-[#B6A93B] dark:bg-[#C9BC4A]",
  "bg-[#6C881B] dark:bg-[#7FA122]",
  "bg-[#662D91] dark:bg-[#8B44C4]",
  "bg-[#253B80] dark:bg-[#3B59B6]",
  "bg-[#6B2D39] dark:bg-[#944151]",
  "bg-[#0E518A] dark:bg-[#1D70B8]",
  "bg-[#BA347B] dark:bg-[#D94695]",
  "bg-[#9CF79C] dark:bg-[#6EE787]",
  "bg-[#BA38A8] dark:bg-[#D946EF]",
  "bg-[#C4B77C] dark:bg-[#D4C78C]",
  "bg-[#C638D6] dark:bg-[#E056F0]",
  "bg-[#9FC172] dark:bg-[#A3CC6E]",
];

export default function ReturnBarChart({
  data,
  emptyMessage = "No Records Found.",
  verticalLabels = false,
}: ReturnBarChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-dashed border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/60 p-8 text-center">
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          {emptyMessage}
        </p>
      </div>
    );
  }

  const maxValue = Math.max(...data.map((d) => Number(d.value || 0)), 1);

  return (
    <div className="w-full flex-1 min-h-0 flex flex-col">
      <div className="w-full px-2 sm:px-3 pt-2 pb-1 flex-1 min-h-0 flex flex-col">
        <div
          className={`flex items-end border-b border-slate-300 dark:border-white/[0.15] px-1 sm:px-2 h-[175px] min-[375px]:h-[195px] min-[425px]:h-[215px] sm:h-[240px] lg:h-auto lg:flex-1 lg:min-h-[155px] ${
            data.length <= 8
              ? "justify-start gap-6 sm:gap-10 pl-4"
              : verticalLabels
              ? data.length > 22
                ? "justify-around gap-1"
                : "justify-around gap-1.5"
              : "justify-around gap-4 sm:gap-6"
          }`}
        >
          {data.map((item, idx) => {
            const val = Number(item.value || 0);
            const pct = Math.max(8, Math.round((val / maxValue) * 100));
            const colorClass = BAR_COLORS[idx % BAR_COLORS.length];

            return (
              <div
                key={`${item.label}-${idx}`}
                className={`group relative flex flex-1 flex-col items-center justify-end h-full ${
                  verticalLabels
                    ? data.length > 25
                      ? "min-w-[20px] max-w-[34px]"
                      : "min-w-0 max-w-[34px]"
                    : "min-w-0 max-w-[140px]"
                }`}
              >
                <div
                  className={`relative w-full transition-all duration-300 shadow-xs hover:brightness-105 flex items-center justify-center ${
                    verticalLabels ? "rounded-t-md" : "rounded-t-xs"
                  } ${colorClass}`}
                  style={{ height: `${pct}%` }}
                  title={`${item.productName || item.label}: ${val}`}
                >
                  <span
                    className={`font-bold text-[#0A0E1A] px-0.5 truncate ${
                      verticalLabels ? "text-[9px] sm:text-[10px]" : "text-xs sm:text-sm"
                    }`}
                  >
                    {val}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div
          className={`shrink-0 flex items-start px-1 sm:px-2 ${
            data.length <= 8
              ? "justify-start gap-6 sm:gap-10 pt-2 pl-4"
              : verticalLabels
              ? data.length > 22
                ? "justify-around gap-1 pt-1.5"
                : "justify-around gap-1.5 pt-1.5"
              : "justify-around gap-4 sm:gap-6 pt-2.5"
          }`}
        >
          {data.map((item, idx) => (
            <div
              key={`label-${item.label}-${idx}`}
              className={`flex-1 flex justify-center ${
                verticalLabels
                  ? data.length > 25
                    ? "min-w-[20px] max-w-[34px]"
                    : "min-w-0 max-w-[34px]"
                  : "min-w-0 max-w-[140px] text-center"
              }`}
            >
              {verticalLabels ? (
                <div className="w-full flex justify-center items-start">
                  <span
                    className="inline-block text-[9px] leading-[1.15] font-semibold text-slate-800 dark:text-slate-200 whitespace-normal break-all select-text"
                    style={{
                      writingMode: "vertical-rl",
                      transform: "rotate(180deg)",
                      maxHeight: "200px",
                    }}
                    title={item.productName || item.label}
                  >
                    {item.label}
                  </span>
                </div>
              ) : (
                <span
                  className="block text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 truncate"
                  title={item.productName || item.label}
                >
                  {item.label}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
