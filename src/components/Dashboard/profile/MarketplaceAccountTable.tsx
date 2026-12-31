"use client";

import { CheckCircle2, Pencil, Trash2, XCircle } from "lucide-react";

import type { MarketplaceAccount } from "@/services/marketplaceAccount/marketplaceAccount.types";
import { MARKETPLACE_LOGOS } from "@/constants/marketplaces";
import { Switch } from "@/components/ui/switch";
import Button from "@/components/ui/Button";

interface Props {
  accounts: MarketplaceAccount[];

  onEdit: (account: MarketplaceAccount) => void;

  onDelete: (account: MarketplaceAccount) => void;

  onToggleStatus: (account: MarketplaceAccount) => void;

  onConnect: (account: MarketplaceAccount) => void;

  onDisconnect?: (account: MarketplaceAccount) => void;
}

export default function MarketplaceAccountTable({
  accounts,
  onEdit,
  onDelete,
  onToggleStatus,
  onConnect,
  onDisconnect,
}: Props) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] shadow-xs">
      <div className="overflow-x-auto custom-scrollbar" style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-x pan-y" }}>
        <table className="w-full min-w-[720px] text-left font-sans">
          <thead className="bg-[#FEFAEE] dark:bg-[#080B11] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] font-bold">
 <tr>
 <th className="px-5 py-2.5 sm:py-3 text-left text-xs sm:text-sm font-bold tracking-wider">
 Marketplace
 </th>

 <th className="px-5 py-2.5 sm:py-3 text-left text-xs sm:text-sm font-bold tracking-wider">
 Seller
 </th>

 <th className="px-5 py-2.5 sm:py-3 text-left text-xs sm:text-sm font-bold tracking-wider">
 Seller Code
 </th>

 <th className="px-5 py-2.5 sm:py-3 text-left text-xs sm:text-sm font-bold tracking-wider">
 Display Name
 </th>

 <th className="px-5 py-2.5 sm:py-3 text-left text-xs sm:text-sm font-bold tracking-wider">
 Status
 </th>

 <th className="px-5 py-2.5 sm:py-3 text-left text-xs sm:text-sm font-bold tracking-wider">
 Connection
 </th>

 <th className="px-5 py-2.5 sm:py-3 text-left text-xs sm:text-sm font-bold tracking-wider">
 Actions
 </th>
 </tr>
 </thead>

          <tbody className="divide-y divide-[#EEF2F7] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
            {accounts.map((account) => (
              <tr key={account.id} className="border-t border-[#E7E0D2] transition hover:bg-[#FCFBF8] dark:border-white/[0.04] dark:hover:bg-white/[0.06]">
                <td className="px-5 py-3.5 text-left">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 dark:bg-white/[0.04] p-1.5 border border-slate-200/60 dark:border-white/[0.08] shrink-0">
                      <img
                        src={
                          MARKETPLACE_LOGOS[
                            account.marketplace.marketplaceCode
                          ] || "/marketplaces/default.png"
                        }
                        alt={account.marketplace.marketplaceName}
                        className="h-10 w-10 sm:h-11 sm:w-11 object-contain"
                      />
                    </div>

                    <div>
                      <p className="font-bold text-[#0A0E1A] text-sm dark:text-slate-100">
                        {account.marketplace.marketplaceName}
                      </p>

                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {account.marketplace.marketplaceCode}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="px-5 py-3.5 text-sm font-semibold text-slate-800 dark:text-slate-200 text-left">{account.sellerName}</td>

                <td className="px-5 py-3.5 text-sm font-mono font-medium text-slate-700 dark:text-slate-300 text-left">
                  {account.sellerCode}
                </td>

                <td className="px-5 py-3.5 text-sm text-slate-700 dark:text-slate-300 text-left">
                  {account.displayName || "--"}
                </td>

                <td className="px-5 py-3.5 text-left">
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={account.isActive}
                      onCheckedChange={() => onToggleStatus(account)}
                    />

                    <span
                      className={`text-xs font-bold ${
                        account.isActive ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {account.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                </td>

                <td className="px-5 py-3.5 text-left">
                  {account.marketplace.marketplaceCode === "SNAPDEAL" && account.connectionStatus !== "NOT_CONNECTED" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="secondary" fullWidth={false} size="sm" onClick={() => onConnect(account)}>Manage</Button>
                      <span className="text-xs">{account.connectionStatus === "CONNECTED" ? "Connected" : "Check access"}</span>
                    </div>
                  ) : account.connectionStatus === "CONNECTED" ? (
                    <Button
                      variant="secondary"
                      fullWidth={false}
                      size="sm"
                      onClick={() => onConnect(account)}
                    >
                      Disconnect
                    </Button>
                  ) : (
                    <Button
                      fullWidth={false}
                      size="sm"
                      onClick={() => onConnect(account)}
                    >
                      Connect
                    </Button>
                  )}
                </td>

                <td className="px-5 py-3.5 text-left">
                  <div className="flex justify-start items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(account)}
                      title="Edit Account"
                      className="grid h-8.5 w-8.5 place-items-center rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#131926] text-slate-700 dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-[#E8C16D]/10 hover:text-[#B88728] dark:hover:text-[#F5C451] transition-all shadow-2xs active:scale-[0.98] cursor-pointer"
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(account)}
                      title="Delete Account"
                      className="grid h-8.5 w-8.5 place-items-center rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-all shadow-2xs active:scale-[0.98] cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
