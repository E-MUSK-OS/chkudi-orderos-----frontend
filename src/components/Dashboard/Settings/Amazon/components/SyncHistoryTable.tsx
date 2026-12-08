"use client";

import React from "react";
import { CheckCircle2, XCircle, AlertCircle, Clock, Eye } from "lucide-react";
import type { AmazonSyncLog } from "../types/amazon.types";

interface SyncHistoryTableProps {
  logs: AmazonSyncLog[];
  loading?: boolean;
  onViewError: (log: AmazonSyncLog) => void;
}

export default function SyncHistoryTable({ logs, loading, onViewError }: SyncHistoryTableProps) {
  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading synchronization logs...
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        No synchronization logs found. Trigger a manual sync or wait for the automated cycle.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs sm:text-sm font-sans">
        <thead className="border-b border-[#F5E6BE] bg-[#FAF8F5] text-[#6A4D1D] dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-[#E8C16D] font-bold">
 <tr>
 <th className="py-2.5 sm:py-3 px-4 text-left">Timestamp</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">Seller Store</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">Operation</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">Status</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">Items / Results</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">Trigger</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">Details</th>
 </tr>
 </thead>
        <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.08] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
          {logs.map((log) => {
            const isSuccess = log.status === "SUCCESS";
            const isFailed = log.status === "FAILED";
            const isPartial = log.status === "PARTIAL";

            return (
              <tr key={log.id} className="hover:bg-[#FAF8F5]/50 dark:hover:bg-white/[0.01]">
                <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap text-left">
                  {new Date(log.startedAt).toLocaleString([], {
                    dateStyle: "short",
                    timeStyle: "medium",
                  })}
                </td>
                <td className="py-3 px-4 font-semibold text-[#0A0E1A] dark:text-white text-left">
                  {log.marketplaceAccount?.displayName || log.marketplaceAccount?.sellerName || "Amazon Account"}
                </td>
                <td className="py-3 px-4 font-medium text-left">
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-white/[0.06] dark:text-slate-300">
                    {log.syncType}
                  </span>
                </td>
                <td className="py-3 px-4 text-left">
                  {isSuccess ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={14} /> Success
                    </span>
                  ) : isFailed ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                      <XCircle size={14} /> Failed
                    </span>
                  ) : isPartial ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                      <AlertCircle size={14} /> Partial
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Clock size={14} /> Running
                    </span>
                  )}
                </td>
                <td className="py-3 px-4 text-xs font-mono text-left">
                  {log.itemsProcessed > 0 ? (
                    <span>
                      {log.itemsProcessed} processed (+{log.itemsCreated} / ~{log.itemsUpdated})
                      {log.itemsFailed > 0 && <span className="text-rose-600 ml-1">({log.itemsFailed} failed)</span>}
                    </span>
                  ) : (
                    <span className="text-slate-400">0 items</span>
                  )}
                </td>
                <td className="py-3 px-4 text-xs text-slate-500 capitalize text-left">
                  {log.triggeredBy.toLowerCase().replace("_", " ")}
                </td>
                <td className="py-3 px-4 text-left">
                  {log.errorMessage || log.details ? (
                    <button
                      type="button"
                      onClick={() => onViewError(log)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:text-amber-700 dark:text-amber-400"
                    >
                      <Eye size={13} /> View
                    </button>
                  ) : (
                    <span className="text-slate-300 dark:text-slate-600">-</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
