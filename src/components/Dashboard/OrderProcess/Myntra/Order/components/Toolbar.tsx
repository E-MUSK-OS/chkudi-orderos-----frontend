"use client";

import React from "react";
import SearchBar from "@/components/ui/SearchBar";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  ArrowRight,
  Layers,
  Printer,
  PackageCheck,
  PackageOpen,
  AlertCircle,
  Boxes,
  Truck,
} from "lucide-react";

interface Props {
  search: string;
  onSearch: (value: string) => void;

  status: "OPEN" | "PRIORITY" | "PICKING" | "DISPATCH" | "TRANSIT";
  onStatusChange: (status: "OPEN" | "PRIORITY" | "PICKING" | "DISPATCH" | "TRANSIT") => void;

  counts: {
    OPEN: number;
    PRIORITY: number;
    PICKING: number;
    DISPATCH: number;
    TRANSIT: number;
  };
  selectedRows: number[];
  pickingOrderType?: "ALL" | "SINGLE" | "COMBO";
  onPickingOrderTypeChange?: (value: "ALL" | "SINGLE" | "COMBO") => void;
  onMoveToPicking: () => void;
  onGeneratePicklist: () => void;
  onMoveToDispatch?: () => void;
  onProcess?: () => void;
}

const Toolbar = ({
  search,
  onSearch,
  status,
  onStatusChange,
  counts,
  selectedRows,
  pickingOrderType = "ALL",
  onPickingOrderTypeChange,
  onMoveToPicking,
  onGeneratePicklist,
  onMoveToDispatch,
  onProcess,
}: Props) => {
  const statusCards = [
    {
      key: "OPEN" as const,
      label: "Open Orders",
      count: counts.OPEN,
      icon: <PackageOpen className="h-4 w-4" />,
      badge: "Open",
      hoverBorder: "hover:border-blue-300 dark:hover:border-blue-500/50",
      iconStyle:
        "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200/60 dark:border-blue-900/40",
      badgeStyle:
        "border-blue-200 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
    },
    {
      key: "PRIORITY" as const,
      label: "Priority Orders",
      count: counts.PRIORITY,
      icon: <AlertCircle className="h-4 w-4" />,
      badge: "Priority",
      hoverBorder: "hover:border-amber-300 dark:hover:border-amber-500/50",
      iconStyle:
        "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-900/40",
      badgeStyle:
        "border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300",
    },
    {
      key: "PICKING" as const,
      label: "In Picking",
      count: counts.PICKING,
      icon: <Boxes className="h-4 w-4" />,
      badge: "Picking",
      hoverBorder: "hover:border-purple-300 dark:hover:border-purple-500/50",
      iconStyle:
        "bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-200/60 dark:border-purple-900/40",
      badgeStyle:
        "border-purple-200 dark:border-purple-900/40 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300",
    },
    {
      key: "DISPATCH" as const,
      label: "Dispatch",
      count: counts.DISPATCH,
      icon: <PackageCheck className="h-4 w-4" />,
      badge: "Dispatch",
      hoverBorder: "hover:border-indigo-300 dark:hover:border-indigo-500/50",
      iconStyle:
        "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200/60 dark:border-indigo-900/40",
      badgeStyle:
        "border-indigo-200 dark:border-indigo-900/40 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300",
    },
    {
      key: "TRANSIT" as const,
      label: "In Transit",
      count: counts.TRANSIT,
      icon: <Truck className="h-4 w-4" />,
      badge: "Transit",
      hoverBorder: "hover:border-emerald-300 dark:hover:border-emerald-500/50",
      iconStyle:
        "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-900/40",
      badgeStyle:
        "border-emerald-200 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Status Stage Cards matching VMS Dashboard */}
      <div className="grid grid-cols-1 min-[425px]:grid-cols-2 gap-3 md:gap-4 xl:grid-cols-5">
        {statusCards.map((card) => {
          const isActive = status === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => onStatusChange(card.key)}
              className={`rounded-2xl sm:rounded-3xl border bg-white dark:bg-[#0F1626] p-4 md:p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)] cursor-pointer ${
                isActive
                  ? "border-[#E8C16D] ring-2 ring-[#E8C16D]/30 dark:border-[#E8C16D]"
                  : `border-[#E7E0D2] dark:border-white/[0.08] ${card.hoverBorder}`
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400 truncate">
                  {card.label}
                </p>
                <div
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${card.iconStyle}`}
                >
                  {card.icon}
                </div>
              </div>

              <div className="mt-3 md:mt-4 flex items-end justify-between gap-2 w-full">
                <h3 className="text-2xl md:text-[22px] lg:text-[24px] xl:text-[26px] lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                  {card.count.toLocaleString()}
                </h3>
                <span
                  className={`rounded-lg border px-2.5 py-0.5 text-[11px] sm:text-xs font-bold shrink-0 ${card.badgeStyle}`}
                >
                  {card.badge}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Searchbar & Stage Actions */}
      <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-4">
        {/* Left side: Search input + Picking Qty Type filter */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
          <SearchBar
            value={search}
            onChange={onSearch}
            placeholder="Search Order ID..."
            ariaLabel="Search Order ID"
            className="w-full min-w-0 md:max-w-md flex-initial"
          />

          {(status === "PICKING" || status === "DISPATCH") && onPickingOrderTypeChange && (
            <ThemeSelectDropdown
              value={pickingOrderType}
              onChange={(val) =>
                onPickingOrderTypeChange(val as "ALL" | "SINGLE" | "COMBO")
              }
              options={[
                { value: "ALL", label: "All Orders" },
                { value: "SINGLE", label: "Single Quantity" },
                { value: "COMBO", label: "Combo Orders" },
              ]}
              icon={
                <Layers className="h-4 w-4 shrink-0 text-[#B88728] dark:text-[#E8C16D]" />
              }
              placeholder="Order Type"
              className="w-full sm:w-48 shrink-0"
              buttonClassName="w-full h-10 sm:h-11 rounded-2xl text-xs sm:text-sm"
              usePortal
            />
          )}
        </div>

        {/* Right side: Action Buttons for selected orders */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0 w-full md:w-auto">
          {(status === "OPEN" || status === "PRIORITY") && (
            <button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={onMoveToPicking}
              className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98]"
            >
              <ArrowRight className="h-4 w-4" />
              <span>Move To In Picking ({selectedRows.length})</span>
            </button>
          )}

          {status === "PICKING" && (
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full md:w-auto">
              <button
                type="button"
                disabled={counts.PICKING === 0}
                onClick={onGeneratePicklist}
                className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#251F14] ring-2 ring-[#E8C16D]/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98]"
              >
                <Printer className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                <span>
                  Generate Picklist (
                  {selectedRows.length > 0 ? selectedRows.length : counts.PICKING})
                </span>
              </button>

              <button
                type="button"
                disabled={selectedRows.length === 0}
                onClick={onMoveToDispatch || (() => {})}
                className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98]"
              >
                <ArrowRight className="h-4 w-4" />
                <span>Move to Dispatch ({selectedRows.length})</span>
              </button>
            </div>
          )}

          {status === "DISPATCH" && (
            <button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={onProcess || (() => {})}
              className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98]"
            >
              <ArrowRight className="h-4 w-4" />
              <span>Move to Transit ({selectedRows.length})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Toolbar;
