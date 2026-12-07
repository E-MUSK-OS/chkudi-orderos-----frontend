"use client";

import { Download, Search } from "lucide-react";
import type { WalletTransaction } from "./types/wallet.types";

import WalletTable from "./WalletTable";
import ReactSelect from "@/components/ui/ReactSelect";

interface Props {
  transactions: WalletTransaction[];
  loading: boolean;
}

const columns = [
  {
    key: "date",
    label: "Date",
  },
  {
    key: "description",
    label: "Description",
  },
  {
    key: "type",
    label: "Type",
  },
  {
    key: "amount",
    label: "Amount",
    align: "right" as const,
  },
  {
    key: "balance",
    label: "Balance",
    align: "right" as const,
  },
];

const options = [
  { label: "All", value: "all" },
  { label: "Credit", value: "credit" },
  { label: "Debit", value: "debit" },
];

export default function AccountHistory({ transactions, loading }: Props) {
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("accessToken") || ""
      : "";

  // const { transactions, loading } = useWallet(token);

  const rows = transactions.map((item) => ({
    date: new Date(item.createdAt).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),

    description: item.description || "-",

    type: item.type === "CREDIT" ? "Credit" : "Debit",

    amount: item.points.toLocaleString(),

    balance: item.balanceAfter.toLocaleString(),
  }));
  return (
    <>
      {/* Filters */}

      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 items-center gap-3">
          {/* Search */}

          <div className="group relative flex h-11 flex-1 items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 shadow-2xs transition-all hover:border-[#E8C16D] focus-within:border-[#E8C16D] focus-within:ring-2 focus-within:ring-[#E8C16D]/30 dark:border-white/[0.08] dark:bg-[#080B11] dark:hover:border-[#F5C451]/50 dark:focus-within:border-[#F5C451] dark:focus-within:ring-[#F5C451]/20">
            <Search size={18} className="text-slate-400 transition-colors group-focus-within:text-[#B88728] dark:text-slate-500 dark:group-focus-within:text-[#F5C451] shrink-0" />

            <input aria-label="Search history"
              type="text"
              placeholder="Search history..."
              className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-200 dark:placeholder:text-slate-500"
            />
          </div>

          {/* Filter */}

          <ReactSelect options={options} defaultValue={options[0]} />
        </div>

        {/* Export */}

        <button className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 bg-[#FEFAEE] px-5 text-sm font-bold text-[#6A4D1D] shadow-2xs transition-all hover:border-[#E8C16D] hover:bg-[#FDF2D1] hover:text-[#4A3514] ring-1 ring-[#E8C16D]/20 dark:ring-0 active:scale-[0.98] dark:border dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08] cursor-pointer">
          <Download size={18} />
          Export
        </button>
      </div>

      {/* Table */}

      <WalletTable title="Account History" columns={columns} rows={rows} />
    </>
  );
}
