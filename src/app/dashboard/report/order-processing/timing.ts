export type Parcel = {
  awb: string;
  orderId: string;
  scanner: string | null;
  scannedAt: string | null;
};

export type Run = {
  batchId: string;
  batchNumber: string;
  operator: string;
  packer: string | null;
  startedAt: string;
  processedAt: string;
  firstPrintedAt?: string | null;
  packedAt: string | null;
  parcels: Parcel[];
};

export function measure(run: Run, now: number) {
  // The report API orders successful scans chronologically, then pending AWBs.
  const scanned = run.parcels.filter((p) => p.scannedAt);
  const first = scanned[0]?.scannedAt;
  const last = scanned[scanned.length - 1]?.scannedAt;
  const pending = run.parcels.length - scanned.length;
  const complete = !!last && pending === 0;
  const start = Date.parse(run.startedAt);
  const end = complete ? Date.parse(last) : now;
  // Packing starts on 1st print (legacy batches without firstPrintedAt fall back to startedAt).
  const packStart = run.firstPrintedAt
    ? Date.parse(run.firstPrintedAt)
    : run.packedAt
      ? start
      : null;
  // A late confirmation cannot add packing time beyond the final scan.
  const packEnd = run.packedAt ? Math.min(Date.parse(run.packedAt), end) : end;
  const packing =
    !run.parcels.length || packStart == null || (complete && !run.packedAt)
      ? null
      : Math.max(0, packEnd - packStart);
  const scanning = first ? Math.max(0, end - Date.parse(first)) : null;
  const overlap =
    first && packStart != null
      ? Math.max(0, Math.min(packEnd, end) - Math.max(packStart, Date.parse(first)))
      : 0;
  const total = run.parcels.length ? Math.max(0, end - start) : null;
  const other =
    total != null
      ? Math.max(0, total - ((packing ?? 0) + (scanning ?? 0) - overlap))
      : null;
  const status = !run.parcels.length
    ? "No matched AWBs"
    : complete
      ? "Completed"
      : first
        ? run.packedAt
          ? "Scanning"
          : packStart != null
            ? "Packing + scanning"
            : "Scanning"
        : run.packedAt
          ? "Awaiting scan"
          : packStart != null
            ? "Packing"
            : "Awaiting 1st print";
  return {
    ...run,
    first,
    last,
    pending,
    status,
    count: scanned.length,
    total,
    packing,
    scanning,
    other,
    overlap: first && run.packedAt && packStart != null ? overlap : null,
    late: !!run.packedAt && complete && Date.parse(run.packedAt) > end,
  };
}

export function scanGap(parcels: Parcel[], i: number) {
  const before = parcels[i - 1]?.scannedAt;
  const current = parcels[i]?.scannedAt;
  return current && before ? Date.parse(current) - Date.parse(before) : null;
}
