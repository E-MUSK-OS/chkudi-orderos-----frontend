"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  History,
  Printer,
  Save,
  ScanBarcode,
  Search,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import {
  repairingReturnService,
  type RepairingReturnItemRow,
  type RepairingReturnPendingIssue,
  type RepairingReturnRecord,
} from "./services/repairingReturn.service";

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

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

interface ScanRow extends RepairingReturnItemRow {
  issueId: string;
  issueNo: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName: string;
  size: string;
}

export default function RepairingReturnDeskView() {
  const router = useRouter();
  const scanRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [records, setRecords] = useState<RepairingReturnRecord[]>([]);
  const [issues, setIssues] = useState<RepairingReturnPendingIssue[]>([]);
  const [preparedBy, setPreparedBy] = useState("");
  const [nextReturnNo, setNextReturnNo] = useState("");

  const [scanMode, setScanMode] = useState<"Receive" | "Short">("Receive");
  const [scanInput, setScanInput] = useState("");
  const [activeRows, setActiveRows] = useState<ScanRow[]>([]);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [historyDateRange, setHistoryDateRange] = useState<{
    start: Date | null;
    end: Date | null;
  }>({ start: null, end: null });

  const [viewingRecord, setViewingRecord] = useState<RepairingReturnRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await repairingReturnService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
      setIssues(Array.isArray(data.issues) ? data.issues : []);
      setPreparedBy(data.preparedBy || "");
      setNextReturnNo(data.nextReturnNo || "RPR/2026-2027/1");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load Repairing Return Desk."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load live DB data on mount.
    void loadData();
  }, [loadData]);

  const handleScan = () => {
    const code = scanInput.trim();
    if (!code) return;
    setScanInput("");

    if (viewingRecord) {
      setViewingRecord(null);
    }

    const q = code.toLowerCase();
    // Match against existing active rows first
    const existingIdx = activeRows.findIndex(
      (r) =>
        r.bundleNo.toLowerCase() === q ||
        r.lotNo.toLowerCase() === q ||
        r.issueNo.toLowerCase() === q ||
        r.productSku.toLowerCase() === q
    );
    if (existingIdx !== -1) {
      setActiveRows((prev) =>
        prev.map((row, idx) => {
          if (idx !== existingIdx) return row;
          const nextRec =
            scanMode === "Receive" ? row.receivedQty + 1 : row.receivedQty;
          const nextShort = scanMode === "Short" ? row.shortQty + 1 : row.shortQty;
          return {
            ...row,
            receivedQty: nextRec,
            shortQty: nextShort,
            pendingQty: Math.max(0, row.issueQty - nextRec - nextShort),
          };
        })
      );
      toast.success(`${scanMode === "Receive" ? "Received" : "Marked short"} +1 for ${code}`);
      scanRef.current?.focus();
      return;
    }

    // Match against live RepairingIssue records in DB
    const matchedIssue = issues.find(
      (iss) =>
        iss.lotNo.toLowerCase() === q ||
        iss.repairingNo.toLowerCase() === q ||
        iss.productSku.toLowerCase() === q ||
        (iss.items || []).some((it) => String(it.size || "").toLowerCase() === q)
    );

    if (!matchedIssue) {
      toast.error(`No matching Repairing Issue found for "${code}".`);
      scanRef.current?.focus();
      return;
    }

    const mapped: ScanRow[] = (matchedIssue.items || []).map((it, idx) => {
      const issueQty = Number(it.qty || 0);
      const isFirst = idx === 0;
      const rec = isFirst && scanMode === "Receive" ? 1 : 0;
      const sht = isFirst && scanMode === "Short" ? 1 : 0;
      return {
        id: it.id || `scan-${matchedIssue.id}-${idx}`,
        issueId: matchedIssue.id,
        issueNo: matchedIssue.repairingNo,
        lotNo: matchedIssue.lotNo,
        productSku: matchedIssue.productSku,
        partyId: matchedIssue.partyId || null,
        partyName: matchedIssue.partyName,
        bundleNo: it.size || `B-${idx + 1}`,
        size: it.size || "-",
        issueQty,
        issuedRemark: it.remark || "",
        receivedQty: rec,
        shortQty: sht,
        pendingQty: Math.max(0, issueQty - rec - sht),
        returnRemark: "",
        penaltyAmount: 0,
        penaltyReason: "",
      };
    });

    if (mapped.length === 0) {
      toast.error(`Issue ${matchedIssue.repairingNo} has no items to return.`);
      return;
    }

    setActiveRows((prev) => [...prev, ...mapped]);
    toast.success(`Loaded ${matchedIssue.repairingNo} (${scanMode} +1)`);
    scanRef.current?.focus();
  };

  const handleSaveScanReturn = async () => {
    if (activeRows.length === 0) return;
    const first = activeRows[0];
    setSaving(true);
    try {
      await repairingReturnService.create({
        returnNo: nextReturnNo,
        returnDate: todayIso(),
        issueId: first.issueId,
        issueNo: first.issueNo,
        partyId: first.partyId || null,
        partyName: first.partyName,
        lotNo: first.lotNo,
        productSku: first.productSku,
        items: activeRows.map((r) => ({
          id: r.id,
          bundleNo: r.bundleNo,
          issueQty: r.issueQty,
          issuedRemark: r.issuedRemark,
          pendingQty: r.pendingQty,
          receivedQty: r.receivedQty,
          shortQty: r.shortQty,
          returnRemark: r.returnRemark,
          penaltyAmount: r.penaltyAmount,
          penaltyReason: r.penaltyReason,
        })),
        preparedBy,
        remark: `Scanned via Return Desk (${scanMode})`,
      });
      toast.success(`Saved ${nextReturnNo} to database.`);
      setActiveRows([]);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save return.");
    } finally {
      setSaving(false);
    }
  };

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    const startMs = historyDateRange.start
      ? new Date(historyDateRange.start).setHours(0, 0, 0, 0)
      : null;
    const endMs = historyDateRange.end
      ? new Date(historyDateRange.end).setHours(23, 59, 59, 999)
      : null;

    return records.filter((r) => {
      if (startMs !== null || endMs !== null) {
        const ms = new Date(r.returnDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (startMs !== null && ms < startMs) return false;
        if (endMs !== null && ms > endMs) return false;
      }
      if (q) {
        const hay = `${r.returnNo} ${r.partyName} ${r.lotNo} ${r.productSku}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, historySearch, historyDateRange]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <DashboardLayout title="Return [ Repairing ]">
      <div className="space-y-4 pb-2">
        {/* Top Scan Header */}
        <div
          className={`${panel} px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Undo2 className="w-5 h-5" />
            </div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Return [ Repairing ]
            </h1>
          </div>

          {/* Center: Receive / Short toggle + Scan Input */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex h-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] p-0.5">
              <button
                type="button"
                onClick={() => setScanMode("Receive")}
                className={`px-3.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  scanMode === "Receive"
                    ? "bg-[#F4D37C] text-[#111827] shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Receive
              </button>
              <button
                type="button"
                onClick={() => setScanMode("Short")}
                className={`px-3.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  scanMode === "Short"
                    ? "bg-rose-500 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Short
              </button>
            </div>

            <div className="relative w-56 sm:w-64">
              <ScanBarcode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={scanRef}
                type="text"
                value={scanInput}
                disabled={Boolean(viewingRecord)}
                onChange={(e) => setScanInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleScan();
                  }
                }}
                placeholder={
                  viewingRecord ? "Close panel to scan..." : "Scan barcode..."
                }
                autoFocus
                className="h-9 w-full pl-9 pr-3 rounded-xl border border-[#E7E0D2] bg-white text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </div>
          </div>

          {/* Right: Back to List + Return History Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/dashboard/production/repairing/return")}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-[#F4D37C]/30 bg-[#FAF8F3] dark:bg-[#1A160D] text-xs font-semibold text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to List
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-white/[0.05] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-[#E8C16D]" />
              Return History
            </button>
          </div>
        </div>

        {/* Main Workspace + Return History Split Drawer */}
        <div
          className={`flex flex-col lg:flex-row min-h-[calc(100vh-190px)] transition-all duration-300 ${
            historyOpen ? "gap-4" : "gap-0"
          }`}
        >
          {/* Left Main Area */}
          <div className={`${panel} flex-1 min-w-0 overflow-hidden flex flex-col`}>
            {viewingRecord ? (
              <>
                <div className="px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                      VIEWING
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {viewingRecord.returnNo}
                    </span>
                    <span className="text-slate-500">
                      {fmtDate(viewingRecord.returnDate)} • {viewingRecord.partyName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePrint}
                      className="inline-flex items-center gap-1.5 h-7 px-3 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#111827] text-xs font-semibold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewingRecord(null)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/[0.06] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Exit view
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto flex-1">
                  <table className="w-full min-w-[760px] text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#8C6D1F] dark:text-[#F4D37C]">
                        <th className="py-2.5 px-3 text-left">RPI Sr No.</th>
                        <th className="py-2.5 px-3 text-left">SKU</th>
                        <th className="py-2.5 px-3 text-left">Bundle</th>
                        <th className="py-2.5 px-3 text-right">Issued Qty</th>
                        <th className="py-2.5 px-3 text-center">Pending Qty</th>
                        <th className="py-2.5 px-3 text-center">Received Qty</th>
                        <th className="py-2.5 px-3 text-center">Short Qty</th>
                        <th className="py-2.5 px-3 text-left">Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                      {(viewingRecord.items || []).map((it, idx) => (
                        <tr key={it.id}>
                          <td className="py-2.5 px-3">
                            {idx === 0 ? (
                              <div>
                                <div className="font-bold text-slate-900 dark:text-white">
                                  {viewingRecord.issueNo || "-"}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {viewingRecord.partyName}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400">│</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-medium">
                            {idx === 0 ? viewingRecord.productSku || "-" : ""}
                          </td>
                          <td className="py-2.5 px-3 font-semibold">{it.bundleNo || "-"}</td>
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                            {it.issueQty}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-flex min-w-[28px] justify-center px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 font-bold">
                              {it.pendingQty}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-flex min-w-[28px] justify-center px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold">
                              {it.receivedQty}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-flex min-w-[28px] justify-center px-2 py-0.5 rounded-full bg-slate-200 dark:bg-white/[0.08] font-bold">
                              {it.shortQty}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">
                            {it.returnRemark || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : activeRows.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                <div className="w-16 h-16 rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center mb-3">
                  <ScanBarcode className="w-8 h-8" />
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {loading ? "Loading data..." : "Ready to receive work"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Scan the first barcode to begin
                </p>
              </div>
            ) : (
              <>
                <div className="px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    Active Scan Session ({activeRows.length} rows)
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveScanReturn()}
                    className="inline-flex items-center gap-1.5 h-8 px-4 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? "Saving..." : "Save Return"}
                  </button>
                </div>
                <div className="overflow-x-auto flex-1">
                  <table className="w-full min-w-[720px] text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#8C6D1F] dark:text-[#F4D37C]">
                        <th className="py-2.5 px-3 text-left">Issue No.</th>
                        <th className="py-2.5 px-3 text-left">Lot / SKU</th>
                        <th className="py-2.5 px-3 text-left">Bundle</th>
                        <th className="py-2.5 px-3 text-right">Issue Qty</th>
                        <th className="py-2.5 px-3 text-center">Pending</th>
                        <th className="py-2.5 px-3 text-center">Received</th>
                        <th className="py-2.5 px-3 text-center">Short</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                      {activeRows.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2.5 px-3 font-semibold">{row.issueNo}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold">{row.lotNo || "-"}</div>
                            <div className="text-[10px] text-slate-500">
                              {row.productSku || "-"}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">{row.bundleNo}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {row.issueQty}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-flex min-w-[28px] justify-center px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 font-bold">
                              {row.pendingQty}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-flex min-w-[28px] justify-center px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">
                              {row.receivedQty}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-flex min-w-[28px] justify-center px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500 font-bold">
                              {row.shortQty}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Right Return History Panel (smooth side-by-side slide) */}
          <aside
            className={`shrink-0 overflow-hidden flex flex-col transition-all duration-300 ease-in-out ${
              historyOpen
                ? `${panel} w-full lg:w-[460px] xl:w-[500px] opacity-100`
                : "w-0 h-0 lg:h-auto opacity-0 pointer-events-none border-0"
            }`}
          >
            <div className="w-full lg:w-[460px] xl:w-[500px] flex flex-col h-full">
              <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <History className="w-4 h-4 text-[#E8C16D]" />
                  Return History
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close
                </button>
              </div>

              <div className="p-3 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="relative w-full min-w-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="RPR, party, lot..."
                      className="h-9 w-full pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                  <div className="w-full min-w-0">
                    <DateRangePicker
                      from={historyDateRange.start ?? undefined}
                      to={historyDateRange.end ?? undefined}
                      onChange={({ from, to }) =>
                        setHistoryDateRange({ start: from ?? null, end: to ?? null })
                      }
                      onClear={() => setHistoryDateRange({ start: null, end: null })}
                      placeholder="Select date range"
                      triggerClassName="h-9 sm:h-9 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3 py-0 text-xs border-[#E7E0D2] bg-[#FAF8F3] dark:border-white/[0.1] dark:bg-[#0B0F1A]"
                    />
                  </div>
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1">
                  {filteredHistory.length} records
                </div>
              </div>

              <div className="px-4 py-2 border-y border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F1A] grid grid-cols-3 text-[11px] font-bold text-[#8C6D1F] dark:text-[#F4D37C]">
                <span>Lot No.</span>
                <span className="text-center">SPR No.</span>
                <span className="text-right">Received</span>
              </div>

              <div className="flex-1 overflow-y-auto">
                {filteredHistory.length === 0 ? (
                  <div className="py-16 text-center text-xs text-slate-500">
                    No return records found
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {filteredHistory.map((rec) => {
                      const active = viewingRecord?.id === rec.id;
                      return (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => setViewingRecord(rec)}
                          className={`w-full px-4 py-3 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                            active
                              ? "bg-[#FFF9EC] dark:bg-[#1A160E]"
                              : "hover:bg-[#FAF8F3] dark:hover:bg-white/[0.03]"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {rec.lotNo || rec.productSku || "-"}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {rec.partyName || "-"}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white">
                              {rec.returnNo}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {fmtDate(rec.returnDate)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="inline-flex min-w-[28px] justify-center px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                              {rec.totalReturnQty}
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
}
