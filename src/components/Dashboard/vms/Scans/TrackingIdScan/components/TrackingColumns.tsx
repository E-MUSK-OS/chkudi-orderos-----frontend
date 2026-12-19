"use client";

import { ColumnDef } from "@tanstack/react-table";

// import { TrackingScanItem } from "../types";
import { VMSItem } from "../../VMS/Admin/types";
import {
  formatVmsCreatedDateTime,
  formatVmsScannedTime,
} from "../utils/istDateTime";
import ScanStatusBadge from "./ScanStatusBadge";
import CopyButton from "@/components/ui/CopyButton";

export const trackingColumns: ColumnDef<VMSItem>[] = [
  {
    accessorKey: "trackingId",
    header: "Tracking ID",
    cell: ({ row }) => (
      <div className="inline-flex items-center gap-1">
        <span className="font-mono font-bold text-[#0A0E1A] dark:text-white tracking-wider text-xs sm:text-sm">
          {row.original.trackingId}
        </span>
        <CopyButton text={row.original.trackingId} />
      </div>
    ),
  },
  {
    accessorKey: "createdAt",
    header: "Date",
    cell: ({ row }) => (
      <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs sm:text-sm">
        {formatVmsCreatedDateTime(row.original.createdAt).date}
      </span>
    ),
  },
  {
    id: "time",
    header: "Time",
    cell: ({ row }) => (
      <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
        {formatVmsCreatedDateTime(row.original.createdAt).time}
      </span>
    ),
  },
  {
    id: "operator",
    header: "Operator",
    cell: ({ row }) => (
      <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs sm:text-sm">
        {row.original.operator?.operatorName ?? "-"}
      </span>
    ),
  },
  {
    id: "account",
    header: "Account",
    cell: ({ row }) => (
      <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs sm:text-sm">
        {row.original.account?.accountName ?? "-"}
      </span>
    ),
  },
  {
    accessorKey: "packingScanStatus",
    header: "Scan Status",
    cell: ({ row }) => (
      <ScanStatusBadge status={row.original.packingScanStatus} />
    ),
  },
  {
    accessorKey: "packingScannedAt",
    header: "Scan Time",
    cell: ({ row }) => (
      <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
        {formatVmsScannedTime(row.original)}
      </span>
    ),
  },
];
