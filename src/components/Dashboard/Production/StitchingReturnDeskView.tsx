"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { StitchingIssueRecord } from "./services/stitchingIssue.service";
import { StitchingReturnRecord } from "./services/stitchingReturn.service";
import {
  ReturnDeskBundleRow,
  StitchingReturnDeskRecord,
  stitchingReturnDeskService,
} from "./services/stitchingReturnDesk.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

interface UnifiedHistoryItem {
  id: string;
  source: "desk" | "return";
  docNo: string;
  entryDate: string;
  lotNo: string;
  productSku: string;
  partyName: string;
  receivedQty: number;
  shortQty: number;
  bundles: ReturnDeskBundleRow[];
}

export default function StitchingReturnDeskView() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [scanMode, setScanMode] = useState<"Receive" | "Short">("Receive");
  const [barcodeInput, setBarcodeInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const [nextDeskNo, setNextDeskNo] = useState("SRD/2026-2027/1");
  const [preparedBy, setPreparedBy] = useState("");
  const [stitchingIssues, setStitchingIssues] = useState<StitchingIssueRecord[]>([]);
  const [stitchingReturns, setStitchingReturns] = useState<StitchingReturnRecord[]>([]);
  const [deskRecords, setDeskRecords] = useState<StitchingReturnDeskRecord[]>([]);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [historyDateRange, setHistoryDateRange] = useState<{
    from?: Date;
    to?: Date;
  }>({});
  const [viewingRecord, setViewingRecord] = useState<UnifiedHistoryItem | null>(null);

  const [scannedRows, setScannedRows] = useState<ReturnDeskBundleRow[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stitchingReturnDeskService.getAll();
      setDeskRecords(Array.isArray(res.records) ? res.records : []);
      setNextDeskNo(res.nextDeskNo || "SRD/2026-2027/1");
      setStitchingIssues(Array.isArray(res.stitchingIssues) ? res.stitchingIssues : []);
      setStitchingReturns(Array.isArray(res.stitchingReturns) ? res.stitchingReturns : []);
      setPreparedBy(res.preparedBy || "");
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Return Desk data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Combined Return History from PostgreSQL ("StitchingReturnDesk" + "StitchingReturn")
  const allHistoryItems = useMemo<UnifiedHistoryItem[]>(() => {
    const deskItems: UnifiedHistoryItem[] = deskRecords.map((d) => ({
      id: d.id,
      source: "desk",
      docNo: d.deskNo,
      entryDate: d.entryDate,
      lotNo: d.lotNo || "",
      productSku: d.productSku || "",
      partyName: d.partyName || "",
      receivedQty: Number(d.receivedQty || 0),
      shortQty: Number(d.shortQty || 0),
      bundles: Array.isArray(d.bundles) ? d.bundles : [],
    }));

    const returnItems: UnifiedHistoryItem[] = stitchingReturns.map((r) => ({
      id: r.id,
      source: "return",
      docNo: r.sprNo,
      entryDate: r.returnDate,
      lotNo: r.lotNo || "",
      productSku: r.productSku || "",
      partyName: r.partyName || "",
      receivedQty: Number(r.returnQty || 0),
      shortQty: Number(r.shortQty || 0),
      bundles: (Array.isArray(r.bundles) ? r.bundles : []).map((b) => ({
        bundleNo: b.bundleNo,
        lotNo: b.lotNo || r.lotNo || "",
        productSku: b.productSku || r.productSku || "",
        partyId: r.partyId || null,
        partyName: r.partyName || null,
        size: b.size || "FREE",
        issuedQty: Number(b.issuedQty || 0),
        pendingQty: Number(b.pendingQty || b.issuedQty || 0),
        receivedQty: Number(b.returnQty || 0),
        shortQty: Number(b.shortQty || 0),
        remark: b.remarks || "",
      })),
    }));

    return [...deskItems, ...returnItems].sort((a, b) => {
      const ta = new Date(a.entryDate || 0).getTime();
      const tb = new Date(b.entryDate || 0).getTime();
      return tb - ta;
    });
  }, [deskRecords, stitchingReturns]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    const from = historyDateRange.from
      ? historyDateRange.from.toISOString().slice(0, 10)
      : "";
    const to = historyDateRange.to
      ? historyDateRange.to.toISOString().slice(0, 10)
      : "";

    return allHistoryItems.filter((item) => {
      if (q) {
        const hay = [item.docNo, item.lotNo, item.productSku, item.partyName]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (from || to) {
        const dStr = item.entryDate ? String(item.entryDate).slice(0, 10) : "";
        if (from && dStr < from) return false;
        if (to && dStr > to) return false;
      }
      return true;
    });
  }, [allHistoryItems, historySearch, historyDateRange]);

  const returnedMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of stitchingReturns) {
      for (const b of r.bundles || []) {
        const key = `${String(b.lotNo || r.lotNo || "").trim()}::${String(b.bundleNo || "").trim()}`;
        map.set(key, (map.get(key) || 0) + Number(b.returnQty || 0) + Number(b.shortQty || 0));
      }
    }
    for (const d of deskRecords) {
      for (const b of d.bundles || []) {
        const key = `${String(b.lotNo || d.lotNo || "").trim()}::${String(b.bundleNo || "").trim()}`;
        map.set(key, (map.get(key) || 0) + Number(b.receivedQty || 0) + Number(b.shortQty || 0));
      }
    }
    return map;
  }, [stitchingReturns, deskRecords]);

  const issuableCatalog = useMemo<ReturnDeskBundleRow[]>(() => {
    const list: ReturnDeskBundleRow[] = [];
    for (const si of stitchingIssues) {
      for (const b of si.bundles || []) {
        const bLot = String(b.lotNo || si.lotNo || "").trim();
        const bNo = String(b.bundleNo || "").trim();
        if (!bNo) continue;
        const issuedQty = Number(b.qty ?? (b as any).bundleQty ?? 0);
        const alreadyRet = returnedMap.get(`${bLot}::${bNo}`) || 0;
        const pendingQty = Math.max(0, issuedQty - alreadyRet);
        if (!list.some((x) => x.lotNo === bLot && x.bundleNo === bNo)) {
          list.push({
            bundleNo: bNo,
            lotNo: bLot,
            productSku: String(b.productSku || si.productSku || ""),
            partyId: si.partyId || null,
            partyName: si.partyName || null,
            size: String(b.size || "FREE"),
            issuedQty,
            pendingQty,
            receivedQty: pendingQty,
            shortQty: 0,
            remark: "",
          });
        }
      }
    }
    return list;
  }, [stitchingIssues, returnedMap]);

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (viewingRecord) return;
    const code = barcodeInput.trim().toLowerCase();
    if (!code) return;

    const found = issuableCatalog.find(
      (b) =>
        b.bundleNo.trim().toLowerCase() === code ||
        `${b.lotNo}::${b.bundleNo}`.toLowerCase() === code ||
        `${b.lotNo}-${b.bundleNo}`.toLowerCase() === code
    );

    if (!found) {
      toast.error(`Barcode "${barcodeInput.trim()}" not found in Stitching Issue.`);
      setBarcodeInput("");
      return;
    }

    const row: ReturnDeskBundleRow = {
      ...found,
      receivedQty: scanMode === "Receive" ? found.pendingQty : 0,
      shortQty: scanMode === "Short" ? found.pendingQty : 0,
    };

    setScannedRows((prev) => {
      const idx = prev.findIndex(
        (x) => x.lotNo === found.lotNo && x.bundleNo === found.bundleNo
      );
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? row : x));
      }
      return [row, ...prev];
    });
    setBarcodeInput("");
    inputRef.current?.focus();
  };

  const updateRow = (idx: number, patch: Partial<ReturnDeskBundleRow>) => {
    setScannedRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const next = { ...r, ...patch };
        const maxQ = Number(next.pendingQty || next.issuedQty || 0);
        if (patch.receivedQty !== undefined) {
          const clamped = Math.max(0, Math.min(maxQ, Number(patch.receivedQty) || 0));
          next.receivedQty = clamped;
          next.shortQty = Math.max(0, maxQ - clamped);
        } else if (patch.shortQty !== undefined) {
          const clampedS = Math.max(0, Math.min(maxQ, Number(patch.shortQty) || 0));
          next.shortQty = clampedS;
          next.receivedQty = Math.max(0, maxQ - clampedS);
        }
        return next;
      })
    );
  };

  const totals = useMemo(
    () =>
      scannedRows.reduce(
        (acc, r) => {
          acc.receivedQty += Number(r.receivedQty || 0);
          acc.shortQty += Number(r.shortQty || 0);
          return acc;
        },
        { receivedQty: 0, shortQty: 0 }
      ),
    [scannedRows]
  );

  const handleSave = async () => {
    if (scannedRows.length === 0) {
      toast.error("Scan at least one barcode first.");
      return;
    }
    setSaving(true);
    try {
      await stitchingReturnDeskService.create({
        deskNo: nextDeskNo,
        scanMode,
        lotNo: Array.from(new Set(scannedRows.map((r) => r.lotNo).filter(Boolean))).join(", "),
        productSku: scannedRows[0]?.productSku || "",
        partyId: scannedRows[0]?.partyId || null,
        partyName: scannedRows[0]?.partyName || null,
        bundles: scannedRows,
        receivedQty: totals.receivedQty,
        shortQty: totals.shortQty,
        preparedBy,
        status: totals.shortQty > 0 ? "Partial" : "Completed",
      });
      toast.success("Return Desk entry saved to database.");
      setScannedRows([]);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Return Desk entry");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout fitViewport title="Return Desk [ Stitching ]">
      <div className="h-full min-h-0 flex flex-col gap-3.5 overflow-hidden">
        {/* Top Bar */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0A0E1A] dark:text-white">
            Return Desk [ Stitching ]
          </h1>

          {/* Center Receive / Short + Scan Barcode */}
          <form
            onSubmit={handleScanSubmit}
            className="flex flex-wrap items-center gap-2.5"
          >
            <div className="inline-flex items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] p-0.5">
              {(["Receive", "Short"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setScanMode(m)}
                  className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    scanMode === m
                      ? m === "Short"
                        ? "bg-rose-500/15 text-rose-500 dark:text-rose-400"
                        : "bg-[#E8C16D] text-[#0A0E1A]"
                      : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="relative group">
              <ScanLine
                className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors text-slate-400 ${
                  scanMode === "Short"
                    ? "group-focus-within:text-rose-500"
                    : "group-focus-within:text-[#E8C16D]"
                }`}
              />
              <input
                ref={inputRef}
                type="text"
                autoFocus={!viewingRecord}
                disabled={Boolean(viewingRecord)}
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder={
                  viewingRecord ? "Close panel to scan..." : "Scan barcode..."
                }
                className={`h-9 w-56 sm:w-64 pl-9 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none transition-colors disabled:opacity-60 ${
                  scanMode === "Short"
                    ? "focus:border-rose-500 focus:ring-1 focus:ring-rose-500/30"
                    : "focus:border-[#E8C16D]"
                }`}
              />
            </div>
          </form>

          {/* Right: Save & Return History */}
          <div className="flex items-center gap-2">
            {scannedRows.length > 0 && !viewingRecord && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-bold bg-[#E8C16D] hover:bg-[#dfb558] text-[#0A0E1A] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? "Saving..." : "Save"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                historyOpen
                  ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                  : "border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D]"
              }`}
            >
              <History className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Return History</span>
            </button>
          </div>
        </section>

        {/* Split Workspace: Main Panel + Sliding Side-by-Side Return History Drawer */}
        <div
          className={`flex-1 flex flex-col lg:flex-row min-h-0 overflow-x-clip transition-all duration-300 ${
            historyOpen ? "gap-3.5" : "gap-0"
          }`}
        >
          {/* Left Main Area */}
          <section className="flex-1 min-w-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col">
            {viewingRecord ? (
              <div className="flex-1 flex flex-col p-4 gap-3 overflow-hidden">
                {/* Viewing Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E7E0D2]/70 dark:border-white/[0.08]">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold text-[10px] uppercase tracking-wider">
                      VIEWING
                    </span>
                    <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                      {viewingRecord.docNo}
                    </span>
                    <span className="text-slate-400">
                      {fmtDate(viewingRecord.entryDate)} • {viewingRecord.partyName || "—"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewingRecord(null)}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-xl text-xs font-semibold text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Exit view</span>
                    </button>
                  </div>
                </div>

                {/* Viewing Table */}
                <div className="min-h-0 flex-1 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-auto">
                  <table className="w-full text-left border-collapse min-w-[820px] text-sm">
                    <thead>
                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                        <th className="py-2.5 px-3">Lot No.</th>
                        <th className="py-2.5 px-3">SKU</th>
                        <th className="py-2.5 px-3">Bundle</th>
                        <th className="py-2.5 px-3">Size</th>
                        <th className="py-2.5 px-3 text-right">Issued Qty</th>
                        <th className="py-2.5 px-3 text-center">Pending Qty</th>
                        <th className="py-2.5 px-3 text-center">Received Qty</th>
                        <th className="py-2.5 px-3 text-center">Short Qty</th>
                        <th className="py-2.5 px-3">Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-sm">
                      {viewingRecord.bundles.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-12 text-center text-slate-400">
                            No bundle details recorded.
                          </td>
                        </tr>
                      ) : (
                        viewingRecord.bundles.map((b, idx) => (
                          <tr key={`${b.bundleNo}-${idx}`}>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-[#0A0E1A] dark:text-white">
                                {idx === 0 ? viewingRecord.lotNo || b.lotNo : ""}
                              </div>
                              {idx === 0 && viewingRecord.partyName && (
                                <div className="text-[10px] text-slate-400">
                                  {viewingRecord.partyName}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-medium">
                              {idx === 0 ? viewingRecord.productSku || b.productSku || "—" : ""}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white">
                              {b.bundleNo}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">{b.size || "—"}</td>
                            <td className="py-2.5 px-3 text-right font-semibold">
                              {b.issuedQty || 0}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className="inline-flex min-w-[32px] justify-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                {b.pendingQty || 0}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className="inline-flex min-w-[32px] justify-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                {b.receivedQty || 0}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-flex min-w-[32px] justify-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  Number(b.shortQty || 0) > 0
                                    ? "bg-rose-500/15 text-rose-500"
                                    : "bg-slate-500/15 text-slate-400"
                                }`}
                              >
                                {b.shortQty || 0}
                              </span>
                            </td>
                            <td
                              className={`py-2.5 px-3 text-xs ${
                                b.remark ? "text-rose-400" : "text-slate-400"
                              }`}
                            >
                              {b.remark || "—"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : loading ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                Loading...
              </div>
            ) : scannedRows.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-2.5">
                <div className="w-14 h-14 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] flex items-center justify-center text-slate-400">
                  <ScanLine className="w-7 h-7" />
                </div>
                <div className="text-sm font-bold text-[#0A0E1A] dark:text-white">
                  Ready to receive work
                </div>
                <div className="text-xs text-slate-400">
                  Scan the first barcode to begin
                </div>
              </div>
            ) : (
              <div className="min-h-0 flex-1 p-4 overflow-auto">
                <div className="min-h-0 flex-1 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-auto">
                  <table className="w-full text-left border-collapse min-w-[900px] text-sm">
                    <thead>
                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase">
                        <th className="py-2.5 px-3 w-10">No.</th>
                        <th className="py-2.5 px-3">Lot No. &amp; Product SKU</th>
                        <th className="py-2.5 px-3">Party / Master</th>
                        <th className="py-2.5 px-3">Bundle No.</th>
                        <th className="py-2.5 px-3">Size</th>
                        <th className="py-2.5 px-3 text-right">Pending Qty.</th>
                        <th className="py-2.5 px-3 text-right">Received Qty.</th>
                        <th className="py-2.5 px-3 text-right">Short Qty.</th>
                        <th className="py-2.5 px-3">Remark</th>
                        <th className="py-2.5 px-3 w-10" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-sm">
                      {scannedRows.map((row, idx) => (
                        <tr key={`${row.lotNo}-${row.bundleNo}`}>
                          <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                          <td className="py-2 px-3">
                            <div className="font-bold text-[#0A0E1A] dark:text-white">
                              {row.lotNo}
                            </div>
                            {row.productSku && (
                              <div className="text-[10px] text-slate-400">
                                {row.productSku}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3">{row.partyName || "—"}</td>
                          <td className="py-2 px-3 font-bold">{row.bundleNo}</td>
                          <td className="py-2 px-3">{row.size}</td>
                          <td className="py-2 px-3 text-right font-semibold">
                            {row.pendingQty}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              min={0}
                              max={row.pendingQty}
                              value={row.receivedQty}
                              onChange={(e) =>
                                updateRow(idx, {
                                  receivedQty: Number(e.target.value) || 0,
                                })
                              }
                              className="w-20 px-2.5 py-1 rounded-full text-right text-xs border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11]"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              min={0}
                              max={row.pendingQty}
                              value={row.shortQty}
                              onChange={(e) =>
                                updateRow(idx, {
                                  shortQty: Number(e.target.value) || 0,
                                })
                              }
                              className="w-20 px-2.5 py-1 rounded-full text-right text-xs border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11]"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.remark}
                              onChange={(e) =>
                                updateRow(idx, { remark: e.target.value })
                              }
                              placeholder="Remark"
                              className="w-full min-w-[120px] px-3 py-1 rounded-full text-xs border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11]"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setScannedRows((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              className="text-rose-500 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#FEFAEE]/60 dark:bg-[#0B101C] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-xs">
                        <td colSpan={6} className="py-2.5 px-3">
                          Total ({scannedRows.length} bundles)
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-600 dark:text-emerald-400">
                          {totals.receivedQty}
                        </td>
                        <td className="py-2.5 px-3 text-right text-rose-600 dark:text-rose-400">
                          {totals.shortQty}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </section>

          {/* Right Side-by-Side Sliding Return History Drawer */}
          <aside
            className={`shrink-0 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] shadow-sm flex flex-col overflow-hidden transition-all duration-300 ease-in-out ${
              historyOpen
                ? "w-full lg:w-[480px] xl:w-[540px] border border-[#E7E0D2] dark:border-white/[0.08] opacity-100 translate-x-0 pointer-events-auto"
                : "w-0 h-0 lg:h-auto border-0 opacity-0 translate-x-full pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#0A0E1A] dark:text-white">
                  <History className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Return History</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHistoryOpen(false);
                    setViewingRecord(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>

              <div className="p-3 border-b border-[#E7E0D2]/70 dark:border-white/[0.08] space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="SPR, party, lot..."
                      className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                  <DateRangePicker
                    from={historyDateRange.from}
                    to={historyDateRange.to}
                    onChange={(range) =>
                      setHistoryDateRange({
                        from: range?.from,
                        to: range?.to,
                      })
                    }
                    placeholder="Select Date Range"
                    className="w-full"
                    triggerClassName="!h-9 !min-h-0 !py-0 px-2.5 text-[11px] rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11]"
                  />
                </div>
                <div className="text-[11px] text-slate-400">
                  {filteredHistory.length} records
                </div>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] sticky top-0 z-10">
                      <th className="py-2 px-3">Lot No.</th>
                      <th className="py-2 px-3">SPR No.</th>
                      <th className="py-2 px-3 text-right">Received</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                    {filteredHistory.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-12 text-center text-slate-400">
                          No return history found.
                        </td>
                      </tr>
                    ) : (
                      filteredHistory.map((item) => {
                        const isSelected = viewingRecord?.id === item.id;
                        return (
                          <tr
                            key={`${item.source}-${item.id}`}
                            onClick={() => setViewingRecord(item)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? "bg-[#FFF9EC] dark:bg-[#1A160E]"
                                : "hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.03]"
                            }`}
                          >
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-[#0A0E1A] dark:text-white">
                                {item.lotNo || "—"}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {item.partyName || "—"}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                {item.docNo}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {fmtDate(item.entryDate)}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                  {item.receivedQty}
                                </span>
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
}
