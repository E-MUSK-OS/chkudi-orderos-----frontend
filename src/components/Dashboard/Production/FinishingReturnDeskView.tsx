"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  History,
  Printer,
  Save,
  ScanLine,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import {
  finishingReturnDeskService,
  type FinishingReturnDeskIssueRef,
  type FinishingReturnDeskRecord,
  type FinishingReturnDeskReturnRef,
  type FrdScannedItem,
} from "./services/finishingReturnDesk.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

function fmtQty(n: number | undefined | null): string {
  const num = Number(n || 0);
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, "");
}

type HistoryEntry = {
  id: string;
  kind: "return" | "desk";
  docNo: string;
  date: string;
  lotNo: string;
  productSku: string;
  processName: string;
  partyName: string;
  qty: number;
  rows: Array<{
    lotNo: string;
    partyName: string;
    productSku: string;
    processName: string;
    size: string;
    issuedQty: number;
    pendingQty: number;
    receivedQty: number;
    shortQty: number;
  }>;
};

export default function FinishingReturnDeskView() {
  const router = useRouter();
  const scanInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scanMode, setScanMode] = useState<"Receive" | "Short">("Receive");
  const [scanValue, setScanValue] = useState("");
  const [scanFocused, setScanFocused] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });

  const [nextDeskNo, setNextDeskNo] = useState("");
  const [preparedBy, setPreparedBy] = useState("");
  const [issues, setIssues] = useState<FinishingReturnDeskIssueRef[]>([]);
  const [returns, setReturns] = useState<FinishingReturnDeskReturnRef[]>([]);
  const [deskRecords, setDeskRecords] = useState<FinishingReturnDeskRecord[]>([]);
  const [scannedItems, setScannedItems] = useState<FrdScannedItem[]>([]);
  const [viewingEntry, setViewingEntry] = useState<HistoryEntry | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await finishingReturnDeskService.getAll();
      setNextDeskNo(data.nextDeskNo || "");
      setPreparedBy(data.preparedBy || "");
      setIssues(Array.isArray(data.finishingIssues) ? data.finishingIssues : []);
      setReturns(Array.isArray(data.finishingReturns) ? data.finishingReturns : []);
      setDeskRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load Return Desk.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load finishing issues and return history on mount.
    void loadData();
  }, [loadData]);

  const usedByIssueSize = useMemo(() => {
    const map = new Map<string, { returned: number; short: number }>();
    for (const ret of returns) {
      for (const d of ret.pcsDetails || []) {
        const key = `${ret.issueId || ""}::${(d.size || "").toLowerCase()}`;
        const cur = map.get(key) || { returned: 0, short: 0 };
        cur.returned += Number(d.returnQty || 0);
        cur.short += Number(d.shortQty || 0);
        map.set(key, cur);
      }
    }
    for (const rec of deskRecords) {
      for (const it of rec.items || []) {
        const key = `${it.issueId || ""}::${(it.size || "").toLowerCase()}`;
        const cur = map.get(key) || { returned: 0, short: 0 };
        cur.returned += Number(it.receivedQty || 0);
        cur.short += Number(it.shortQty || 0);
        map.set(key, cur);
      }
    }
    return map;
  }, [returns, deskRecords]);

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = scanValue.trim().toLowerCase();
    if (!q) return;

    const matched = issues.filter((issue) =>
      [issue.fpiNo, issue.lotNo, issue.productSku, issue.partyName, issue.processName]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );

    if (!matched.length) {
      toast.error(`No finishing issue found matching "${scanValue.trim()}".`);
      return;
    }

    const issue = matched[0];
    const details = Array.isArray(issue.pcsDetails) ? issue.pcsDetails : [];
    const newItems: FrdScannedItem[] = [];

    if (!details.length) {
      newItems.push({
        id: `${issue.id}-default-${Date.now()}`,
        issueId: issue.id,
        fpiNo: issue.fpiNo,
        lotNo: issue.lotNo || "-",
        productSku: issue.productSku || "-",
        processName: issue.processName || "Finishing",
        partyId: issue.partyId || null,
        partyName: issue.partyName || "-",
        size: "-",
        issuedQty: Number(issue.qty || 0),
        pendingQty: Number(issue.qty || 0),
        receivedQty: scanMode === "Receive" ? 1 : 0,
        shortQty: scanMode === "Short" ? 1 : 0,
      });
    } else {
      for (const detail of details) {
        const sz = String(detail.size || "-").trim() || "-";
        const issuedQty = Number(detail.issueQty || 0);
        const used = usedByIssueSize.get(`${issue.id}::${sz.toLowerCase()}`) || {
          returned: 0,
          short: 0,
        };
        const pendingQty = Math.max(0, issuedQty - used.returned - used.short);
        newItems.push({
          id: `${issue.id}-${sz}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          issueId: issue.id,
          fpiNo: issue.fpiNo,
          lotNo: issue.lotNo || "-",
          productSku: issue.productSku || "-",
          processName: issue.processName || "Finishing",
          partyId: issue.partyId || null,
          partyName: issue.partyName || "-",
          size: sz,
          issuedQty,
          pendingQty,
          receivedQty: scanMode === "Receive" ? pendingQty : 0,
          shortQty: scanMode === "Short" ? pendingQty : 0,
        });
      }
    }

    setViewingEntry(null);
    setScannedItems((current) => {
      const existingKeys = new Set(current.map((c) => `${c.issueId}::${c.size}`));
      const fresh = newItems.filter((item) => !existingKeys.has(`${item.issueId}::${item.size}`));
      if (!fresh.length) {
        toast.info(`Issue ${issue.fpiNo} is already loaded.`);
        return current;
      }
      toast.success(`Loaded ${issue.fpiNo} (${fresh.length} size${fresh.length > 1 ? "s" : ""}).`);
      return [...current, ...fresh];
    });
    setScanValue("");
  };

  const updateScannedQty = (
    id: string,
    key: "receivedQty" | "shortQty",
    val: string
  ) => {
    const num = Math.max(0, Number(val) || 0);
    setScannedItems((current) =>
      current.map((item) => (item.id === id ? { ...item, [key]: num } : item))
    );
  };

  const removeScannedItem = (id: string) => {
    setScannedItems((current) => current.filter((item) => item.id !== id));
  };

  const handleSave = async () => {
    if (!scannedItems.length) {
      toast.error("Scan at least one barcode before saving.");
      return;
    }
    const receivedQty = scannedItems.reduce((s, it) => s + Number(it.receivedQty || 0), 0);
    const shortQty = scannedItems.reduce((s, it) => s + Number(it.shortQty || 0), 0);
    if (receivedQty + shortQty <= 0) {
      toast.error("Enter a received or short quantity before saving.");
      return;
    }

    setSaving(true);
    try {
      const first = scannedItems[0];
      const saved = await finishingReturnDeskService.create({
        deskNo: nextDeskNo,
        scanMode,
        lotNo: Array.from(new Set(scannedItems.map((it) => it.lotNo).filter(Boolean))).join(", "),
        productSku: first.productSku || "",
        processName: first.processName || "Finishing",
        partyId: first.partyId || null,
        partyName: first.partyName || "",
        items: scannedItems,
        receivedQty,
        shortQty,
        preparedBy,
        status: shortQty > 0 ? "Partial" : "Completed",
      });
      toast.success(`Saved ${saved.deskNo}`);
      setScannedItems([]);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save return desk entry.");
    } finally {
      setSaving(false);
    }
  };

  const allHistory = useMemo<HistoryEntry[]>(() => {
    const returnEntries: HistoryEntry[] = returns.map((r) => ({
      id: r.id,
      kind: "return",
      docNo: r.fprNo || "-",
      date: r.returnDate || "",
      lotNo: r.lotNo || "-",
      productSku: r.productSku || "-",
      processName: r.processName || "Finishing",
      partyName: r.partyName || "-",
      qty: Number(r.returnQty || 0),
      rows: (r.pcsDetails || []).map((d) => {
        const issued = Number(d.issuedQty || 0);
        const past = Number(d.pastQty || 0);
        const pastShort = Number(d.pastShortQty || 0);
        const pending = Math.max(0, issued - past - pastShort);
        return {
          lotNo: r.lotNo || "-",
          partyName: r.partyName || "-",
          productSku: r.productSku || "-",
          processName: r.processName || "Finishing",
          size: d.size || "-",
          issuedQty: issued,
          pendingQty: pending,
          receivedQty: Number(d.returnQty || 0),
          shortQty: Number(d.shortQty || 0),
        };
      }),
    }));

    const deskEntries: HistoryEntry[] = deskRecords.map((d) => ({
      id: d.id,
      kind: "desk",
      docNo: d.deskNo || "-",
      date: d.entryDate || d.createdAt,
      lotNo: d.lotNo || "-",
      productSku: d.productSku || "-",
      processName: d.processName || "Finishing",
      partyName: d.partyName || "-",
      qty: Number(d.receivedQty || 0),
      rows: (d.items || []).map((it) => ({
        lotNo: it.lotNo || d.lotNo || "-",
        partyName: it.partyName || d.partyName || "-",
        productSku: it.productSku || d.productSku || "-",
        processName: it.processName || d.processName || "Finishing",
        size: it.size || "-",
        issuedQty: Number(it.issuedQty || 0),
        pendingQty: Number(it.pendingQty || 0),
        receivedQty: Number(it.receivedQty || 0),
        shortQty: Number(it.shortQty || 0),
      })),
    }));

    return [...returnEntries, ...deskEntries].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [returns, deskRecords]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return allHistory.filter((entry) => {
      if (dateRange.start || dateRange.end) {
        const d = entry.date ? new Date(entry.date) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
        if (dateRange.start && d < new Date(new Date(dateRange.start).setHours(0, 0, 0, 0))) {
          return false;
        }
        if (dateRange.end && d > new Date(new Date(dateRange.end).setHours(23, 59, 59, 999))) {
          return false;
        }
      }
      if (!q) return true;
      return [entry.docNo, entry.lotNo, entry.partyName, entry.productSku, entry.processName]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [allHistory, historySearch, dateRange]);

  const handlePrintViewing = () => {
    if (!viewingEntry) return;
    if (viewingEntry.kind === "return") {
      router.push(
        `/dashboard/production/in-house/finishing/return/view/${encodeURIComponent(
          viewingEntry.id
        )}`
      );
      return;
    }
    window.print();
  };

  const scanInputBorder =
    scanMode === "Short" && scanFocused
      ? "border-rose-500 ring-2 ring-rose-500/25"
      : "border-[#E7E0D2] dark:border-white/[0.1] focus-within:border-[#E8C16D] focus-within:ring-2 focus-within:ring-[#E8C16D]/25";

  return (
    <DashboardLayout title="Return Desk [ Finishing ]">
      <div className="flex flex-col gap-3.5 font-sans min-w-0 w-full">
        {/* Top Bar */}
        <section className={`${panel} px-4 py-3 sm:px-5 sm:py-3.5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-[#0A0E1A] dark:text-white whitespace-nowrap">
              Return Desk [ Finishing ]
            </h1>

            {/* Center: Receive / Short Toggle + Scan Input */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] p-0.5">
                <button
                  type="button"
                  onClick={() => setScanMode("Receive")}
                  className={`h-8 px-3.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    scanMode === "Receive"
                      ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                      : "text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  Receive
                </button>
                <button
                  type="button"
                  onClick={() => setScanMode("Short")}
                  className={`h-8 px-3.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    scanMode === "Short"
                      ? "bg-rose-500 text-white shadow-xs"
                      : "text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  Short
                </button>
              </div>

              <form onSubmit={handleScanSubmit}>
                <div
                  className={`flex h-9 w-56 sm:w-64 items-center gap-2 rounded-full border bg-white px-3.5 transition-all dark:bg-[#080B11] ${scanInputBorder}`}
                >
                  <ScanLine
                    className={`h-3.5 w-3.5 shrink-0 ${
                      scanMode === "Short" && scanFocused ? "text-rose-500" : "text-slate-400"
                    }`}
                  />
                  <input
                    ref={scanInputRef}
                    type="text"
                    disabled={Boolean(viewingEntry)}
                    value={scanValue}
                    onFocus={() => setScanFocused(true)}
                    onBlur={() => setScanFocused(false)}
                    onChange={(e) => setScanValue(e.target.value)}
                    placeholder={
                      viewingEntry ? "Close panel to scan..." : "Scan barcode..."
                    }
                    className="w-full bg-transparent text-xs font-medium text-[#0A0E1A] placeholder:text-slate-400 outline-none dark:text-white disabled:cursor-not-allowed"
                  />
                </div>
              </form>
            </div>

            {/* Right: Return History Button */}
            <button
              type="button"
              onClick={() => setHistoryOpen((open) => !open)}
              className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition-all cursor-pointer ${
                historyOpen
                  ? "border-[#E8C16D] bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                  : "border-[#E7E0D2] bg-white text-[#0A0E1A] hover:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Return History</span>
            </button>
          </div>
        </section>

        {/* Main Workspace + Slide-over Return History Drawer */}
        <div className="relative flex min-h-[calc(100dvh-210px)] gap-3.5 min-w-0">
          {/* Left / Main Area */}
          <section className={`${panel} flex-1 min-w-0 flex flex-col overflow-hidden`}>
            {viewingEntry ? (
              <div className="flex flex-col flex-1">
                {/* Viewing Banner */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5E6BE] bg-[#FFF9EC] px-4 py-2.5 dark:border-[#E8C16D]/20 dark:bg-[#1E1A11]">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                      VIEWING
                    </span>
                    <span className="font-mono font-black text-[#0A0E1A] dark:text-white">
                      {viewingEntry.docNo}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {fmtDate(viewingEntry.date)}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-[#0A0E1A] dark:text-slate-200 uppercase">
                      {viewingEntry.partyName}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {viewingEntry.processName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePrintViewing}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E7E0D2] bg-white px-3 text-xs font-bold text-[#0A0E1A] hover:border-[#E8C16D] dark:border-white/[0.12] dark:bg-[#0B0E14] dark:text-white cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewingEntry(null)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-slate-600 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/[0.06] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Exit view</span>
                    </button>
                  </div>
                </div>

                {/* Viewing Table */}
                <div className="overflow-x-auto custom-scrollbar flex-1 p-3 sm:p-4">
                  <div className="overflow-hidden rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                    <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                          <th className="px-3.5 py-2.5">Lot No.</th>
                          <th className="px-3.5 py-2.5">SKU / Process</th>
                          <th className="px-3.5 py-2.5 text-center">Size</th>
                          <th className="px-3.5 py-2.5 text-right">Issue Qty</th>
                          <th className="px-3.5 py-2.5 text-center">Pending</th>
                          <th className="px-3.5 py-2.5 text-center">Received</th>
                          <th className="px-3.5 py-2.5 text-center">Short</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {viewingEntry.rows.map((row, idx) => (
                          <tr
                            key={`${row.lotNo}-${row.size}-${idx}`}
                            className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02]"
                          >
                            <td className="px-3.5 py-2.5">
                              {idx === 0 && (
                                <>
                                  <div className="font-bold text-[#0A0E1A] dark:text-white">
                                    {row.lotNo}
                                  </div>
                                  <div className="text-[10px] text-slate-500 uppercase">
                                    {row.partyName}
                                  </div>
                                </>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5">
                              {idx === 0 && (
                                <>
                                  <div className="font-bold text-[#0A0E1A] dark:text-white">
                                    {row.productSku}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {row.processName}
                                  </div>
                                </>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5 text-center">
                              <span className="inline-flex min-w-7 items-center justify-center rounded-md border border-[#E7E0D2] bg-slate-50 px-2 py-0.5 font-bold text-[#0A0E1A] dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-white">
                                {row.size}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-slate-600 dark:text-slate-300">
                              {fmtQty(row.issuedQty)}
                            </td>
                            <td className="px-3.5 py-2.5 text-center">
                              <span className="inline-flex min-w-9 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 font-mono font-bold text-amber-600 dark:text-amber-300">
                                {fmtQty(row.pendingQty)}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-center">
                              <span className="inline-flex min-w-9 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-0.5 font-mono font-bold text-emerald-600 dark:text-emerald-300">
                                {fmtQty(row.receivedQty)}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-center">
                              <span
                                className={`inline-flex min-w-9 items-center justify-center rounded-full border px-2.5 py-0.5 font-mono font-bold ${
                                  row.shortQty > 0
                                    ? "border-rose-400/50 bg-rose-500/15 text-rose-600 dark:text-rose-300"
                                    : "border-slate-200 bg-slate-100 text-slate-500 dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-slate-400"
                                }`}
                              >
                                {fmtQty(row.shortQty)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : scannedItems.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
                <div className="grid h-16 w-16 place-items-center rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-500">
                  <ScanLine className="h-8 w-8" />
                </div>
                <div>
                  <p className="text-base font-bold text-[#0A0E1A] dark:text-slate-200">
                    {scanMode === "Short"
                      ? "Ready to mark short finishing work"
                      : "Ready to receive finishing work"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Scan the first barcode to begin
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-between p-4">
                <div className="overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                  <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                        <th className="px-3.5 py-2.5">Lot No.</th>
                        <th className="px-3.5 py-2.5">SKU / Process</th>
                        <th className="px-3.5 py-2.5 text-center">Size</th>
                        <th className="px-3.5 py-2.5 text-right">Issue Qty</th>
                        <th className="px-3.5 py-2.5 text-right">Pending</th>
                        <th className="px-3.5 py-2.5 text-right">Received</th>
                        <th className="px-3.5 py-2.5 text-right">Short</th>
                        <th className="w-12 px-2 py-2.5 text-center" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {scannedItems.map((item) => (
                        <tr key={item.id} className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02]">
                          <td className="px-3.5 py-2.5">
                            <div className="font-bold text-[#0A0E1A] dark:text-white">
                              {item.lotNo}
                            </div>
                            <div className="text-[10px] text-slate-500 uppercase">
                              {item.partyName}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="font-semibold text-[#0A0E1A] dark:text-white">
                              {item.productSku}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {item.processName} · {item.fpiNo}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-center font-bold">{item.size}</td>
                          <td className="px-3.5 py-2.5 text-right font-mono">
                            {fmtQty(item.issuedQty)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-amber-600 dark:text-amber-300">
                            {fmtQty(item.pendingQty)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={item.receivedQty}
                              onChange={(e) =>
                                updateScannedQty(item.id, "receivedQty", e.target.value)
                              }
                              className="h-8 w-20 rounded-full border border-[#E7E0D2] bg-white px-2.5 text-right font-mono text-xs font-semibold outline-none focus:border-[#E8C16D] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-white"
                            />
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={item.shortQty}
                              onChange={(e) =>
                                updateScannedQty(item.id, "shortQty", e.target.value)
                              }
                              className="h-8 w-20 rounded-full border border-[#E7E0D2] bg-white px-2.5 text-right font-mono text-xs font-semibold outline-none focus:border-rose-400 dark:border-white/[0.12] dark:bg-[#080B11] dark:text-white"
                            />
                          </td>
                          <td className="px-2 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => removeScannedItem(item.id)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E0D2] pt-3 dark:border-white/[0.08]">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Desk No:{" "}
                    <span className="font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                      {nextDeskNo || "FRD/—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setScannedItems([])}
                      className="h-9 rounded-xl border border-[#E7E0D2] px-4 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-white/[0.1] dark:text-slate-300 dark:hover:bg-white/[0.05] cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSave()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#E8C16D] px-5 text-xs font-bold text-[#0A0E1A] hover:bg-[#d4af5a] disabled:opacity-60 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{saving ? "Saving..." : "Save Return"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Right Slide-over Return History Drawer */}
          <aside
            className={`${panel} shrink-0 flex flex-col overflow-hidden transition-all duration-300 ease-in-out ${
              historyOpen
                ? "w-full lg:w-[480px] xl:w-[540px] opacity-100"
                : "w-0 border-0 opacity-0 pointer-events-none"
            }`}
            aria-hidden={!historyOpen}
          >
            <div className="flex h-full w-full min-w-0 flex-col">
              <div className="flex items-center justify-between gap-2 border-b border-[#E7E0D2] px-4 py-3.5 dark:border-white/[0.08]">
                <div className="flex items-center gap-2 text-sm font-black text-[#0A0E1A] dark:text-white">
                  <History className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Return History</span>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Close</span>
                </button>
              </div>

              <div className="space-y-2.5 border-b border-[#E7E0D2] p-3.5 dark:border-white/[0.08]">
                <div className="flex min-w-0 flex-col items-center gap-2 sm:flex-row">
                  <label className="relative w-full min-w-0 flex-1">
                    <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="FPR, party, lot..."
                      className="h-9 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                    />
                  </label>
                  <DateRangePicker
                    from={dateRange.start ?? undefined}
                    to={dateRange.end ?? undefined}
                    onChange={({ from, to }) =>
                      setDateRange({ start: from ?? null, end: to ?? null })
                    }
                    onClear={() => setDateRange({ start: null, end: null })}
                    placeholder="Select date range"
                    triggerClassName="h-9 w-full min-w-0 shrink-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-white dark:border-white/[0.1] dark:bg-[#080B11] sm:w-[220px] lg:w-[240px]"
                  />
                </div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {filteredHistory.length} record{filteredHistory.length === 1 ? "" : "s"}
                </div>
              </div>

              <div className="grid grid-cols-[1fr_1.15fr_auto] gap-2 border-b border-[#E7E0D2] bg-[#FEFAEE]/70 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                <span>Lot No.</span>
                <span>FPR No.</span>
                <span className="text-right pr-4">Qty</span>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-white/[0.05]">
                {loading ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Loading history…
                  </div>
                ) : filteredHistory.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    No return records found
                  </div>
                ) : (
                  filteredHistory.map((entry) => {
                    const isActive = viewingEntry?.id === entry.id;
                    return (
                      <button
                        key={`${entry.kind}-${entry.id}`}
                        type="button"
                        onClick={() => setViewingEntry(entry)}
                        className={`grid w-full grid-cols-[1fr_1.15fr_auto] items-center gap-2 px-4 py-3 text-left transition-colors cursor-pointer ${
                          isActive
                            ? "bg-[#FFF9EC] dark:bg-[#1A160E]"
                            : "hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.03]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#0A0E1A] dark:text-white">
                            {entry.lotNo}
                          </div>
                          <div className="truncate text-[10px] text-slate-500 uppercase">
                            {entry.partyName}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-mono text-xs font-bold text-[#0A0E1A] dark:text-white">
                            {entry.docNo}
                          </div>
                          <div className="truncate text-[10px] text-slate-500">
                            {entry.processName} · {fmtDate(entry.date)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="inline-flex min-w-8 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                            {fmtQty(entry.qty)}
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
}
