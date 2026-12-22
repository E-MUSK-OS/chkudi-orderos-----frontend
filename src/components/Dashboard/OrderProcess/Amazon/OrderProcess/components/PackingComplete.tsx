"use client";

import { useQuery } from "@tanstack/react-query";
import { PackageCheck } from "lucide-react";
import { api } from "@/services/api";

type Packing = { batchNumber: string; packedAt: string | null };

export default function PackingComplete({ batchId, allPrinted }: { batchId: string; allPrinted: boolean }) {
  const query = useQuery({
    queryKey: ["amazon-packing", batchId, allPrinted],
    queryFn: async () => {
      const path = "/amazon-orders/batches/" + encodeURIComponent(batchId) + "/packing";
      return (await api.get<{ data: Packing | null }>(path, localStorage.getItem("accessToken") || "")).data;
    },
    // The final print can still be saving when the local counter reaches zero.
    refetchInterval: q => {
      if (!q.state.data || q.state.data.packedAt) return false;
      return allPrinted && q.state.dataUpdateCount < 6 ? 2000 : 30000;
    },
  });
  if (!query.data) return null;
  const { packedAt, batchNumber } = query.data;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200/70 bg-amber-50/50 p-3 text-sm dark:border-white/10 dark:bg-white/5">
      <PackageCheck size={20} className="text-amber-600" />
      <strong>{batchNumber}</strong>
      <span className="text-xs text-slate-600 dark:text-slate-300">
        {packedAt
          ? "Packing completed at " + new Date(packedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST"
          : allPrinted ? "Waiting for print confirmation?" : "Packing in progress"}
      </span>
    </div>
  );
}
