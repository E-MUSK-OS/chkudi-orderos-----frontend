"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calculator,
  Check,
  ClipboardList,
  FileText,
  Printer,
  Save,
  Search,
  Shirt,
  SlidersHorizontal,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import { CuttingLotOption, CuttingPartyOption } from "./services/cuttingOrder.service";
import {
  PreFinishingReturnRecord,
  PfrBundleRow,
  PfrLotEntry,
  PfrUserOption,
  PreFinishingIssueRef,
  preFinishingReturnService,
} from "./services/preFinishingReturn.service";

const LIST_PATH = "/dashboard/production/in-house/pre-finishing/return";

const WORKSITE_OPTIONS = [
  { value: "In House", label: "In House" },
  { value: "Out Side", label: "Out Side" },
];

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toIsoDate(val?: string | null): string {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function CreatePreFinishingReturnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");
  const modeParam = searchParams.get("mode") === "scan" ? "Scan" : "Manual";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Reference data
  const [allReturns, setAllReturns] = useState<PreFinishingReturnRecord[]>([]);
  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [preFinishingIssues, setPreFinishingIssues] = useState<PreFinishingIssueRef[]>([]);
  const [users, setUsers] = useState<PfrUserOption[]>([]);

  // Form fields
  const [pfrNo, setPfrNo] = useState("");
  const [returnDate, setReturnDate] = useState(todayIso());
  const [worksiteType, setWorksiteType] = useState("In House");
  const [processName, setProcessName] = useState("");
  const [processRate, setProcessRate] = useState<number>(0);
  const [returnMode] = useState<"Manual" | "Scan">(modeParam);
  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGstin, setPartyGstin] = useState("");
  const [selectedLotNos, setSelectedLotNos] = useState<string[]>([]);
  const [bundles, setBundles] = useState<PfrBundleRow[]>([]);
  const [preparedBy, setPreparedBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");

  // UI state
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [drawerLotSearch, setDrawerLotSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await preFinishingReturnService.getAll();
      setAllReturns(Array.isArray(res.returns) ? res.returns : []);
      setParties(Array.isArray(res.parties) ? res.parties : []);
      setLots(Array.isArray(res.lots) ? res.lots : []);
      setPreFinishingIssues(Array.isArray(res.preFinishingIssues) ? res.preFinishingIssues : []);
      setUsers(Array.isArray(res.users) ? res.users : []);

      if (editId) {
        const found = (res.returns || []).find((r: PreFinishingReturnRecord) => r.id === editId);
        if (!found) {
          toast.error("Pre Finishing Return record not found");
          router.push(LIST_PATH);
          return;
        }
        setPfrNo(found.pfrNo || "");
        setReturnDate(toIsoDate(found.returnDate) || todayIso());
        setWorksiteType(found.worksiteType || "In House");
        setProcessName(found.processName || "");
        setProcessRate(Number(found.processRate || 0));
        setPartyId(found.partyId || "");
        setPartyName(found.partyName || "");
        setPartyMobile(found.partyMobile || "");
        setPartyAddress(found.partyAddress || "");
        setPartyGstin(found.partyGstin || "");
        const lotList = Array.isArray(found.lots)
          ? found.lots.map((l) => l.lotNo).filter(Boolean)
          : found.lotNo ? [found.lotNo] : [];
        setSelectedLotNos(lotList);
        setBundles(Array.isArray(found.bundles) ? found.bundles.map((b) => ({
          ...b,
          issuedQty: b.issuedQty ?? 0,
          pendingQty: b.pendingQty ?? 0,
          returnQty: b.returnQty ?? 0,
          shortQty: b.shortQty ?? 0,
        })) : []);
        setPreparedBy(found.preparedBy || res.preparedBy || "");
        setCheckedBy(found.checkedBy || "");
        setPartyDrawerOpen(false);
      } else {
        setPfrNo(res.nextPfrNo || "");
        setPreparedBy(res.preparedBy || "");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load form data");
    } finally {
      setLoading(false);
    }
  }, [editId, router]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    if (!editId) {
      const timer = setTimeout(() => setPartyDrawerOpen(true), 150);
      return () => clearTimeout(timer);
    }
  }, [editId]);

  // Already returned qty per (lotNo::bundleNo), excluding current edit
  const returnedQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const ret of allReturns) {
      if (editId && ret.id === editId) continue;
      for (const b of ret.bundles || []) {
        const key = `${String(b.lotNo || "").trim()}::${String(b.bundleNo || "").trim()}`;
        map.set(key, (map.get(key) || 0) + (Number(b.returnQty) || 0) + (Number(b.shortQty) || 0));
      }
    }
    return map;
  }, [allReturns, editId]);

  // Available lots from PreFinishingIssue filtered by selected party
  const drawerLotRows = useMemo(() => {
    const lotMap = new Map<string, {
      lotNo: string; productSku: string; category: string; partyName: string;
      imageUrl?: string | null; source: string; pfiNo: string; processName: string; qty: number;
    }>();

    for (const iss of preFinishingIssues) {
      if (partyId && iss.partyId && iss.partyId !== partyId) continue;
      const issLots = Array.isArray(iss.lots) && iss.lots.length > 0
        ? iss.lots
        : iss.lotNo ? [{ lotNo: iss.lotNo, productSku: iss.productSku }] : [];

      for (const il of issLots) {
        if (!il.lotNo) continue;
        const pt = lots.find((l) => l.lotNo === il.lotNo);
        const existing = lotMap.get(il.lotNo);
        const lotQtyFromBundles = (iss.bundles || [])
          .filter((b) => (b.lotNo || iss.lotNo) === il.lotNo)
          .reduce((s, b) => s + (Number(b.qty) || 0), 0);
        const addQty = lotQtyFromBundles > 0 ? lotQtyFromBundles : Number(iss.qty) || 0;
        if (existing) {
          existing.qty += addQty;
        } else {
          lotMap.set(il.lotNo, {
            lotNo: il.lotNo,
            productSku: il.productSku || pt?.productSku || "",
            category: pt?.category || "-",
            partyName: pt?.partyName || "-",
            imageUrl: pt?.imageUrl,
            source: iss.pfiNo || "Pre Finishing",
            pfiNo: iss.pfiNo || "",
            processName: iss.processName || "",
            qty: addQty,
          });
        }
      }
    }
    return Array.from(lotMap.values());
  }, [preFinishingIssues, lots, partyId]);

  // Build bundles from PreFinishingIssues for selected lots
  const syncLotData = useCallback((lotList: string[]) => {
    const lotSet = new Set(lotList);
    const nextBundles: PfrBundleRow[] = [];
    let detectedProcess = "";

    for (const iss of preFinishingIssues) {
      if (partyId && iss.partyId && iss.partyId !== partyId) continue;
      for (const b of iss.bundles || []) {
        const bLot = String(b.lotNo || iss.lotNo || "").trim();
        if (!lotSet.has(bLot)) continue;
        if (!detectedProcess && iss.processName) detectedProcess = iss.processName;
        const bNo = String(b.bundleNo || "").trim();
        const issued = Number(b.qty || 0);
        const alreadyReturned = returnedQtyMap.get(`${bLot}::${bNo}`) || 0;
        const avail = Math.max(0, issued - alreadyReturned);
        nextBundles.push({
          bundleNo: bNo,
          lotNo: bLot,
          productSku: String(b.productSku || iss.productSku || ""),
          size: String(b.size || ""),
          pfiNo: iss.pfiNo,
          issuedQty: issued,
          pastReturnQty: alreadyReturned,
          pastShortQty: 0,
          pendingQty: avail,
          returnQty: avail,
          shortQty: 0,
          remarks: "",
        });
      }
    }

    if (!processName && detectedProcess) setProcessName(detectedProcess);
    setBundles(nextBundles);
  }, [preFinishingIssues, partyId, returnedQtyMap, processName]);

  const handleToggleDrawerLot = (lotNoVal: string) => {
    setSelectedLotNos((prev) => {
      const next = prev.includes(lotNoVal) ? prev.filter((x) => x !== lotNoVal) : [...prev, lotNoVal];
      syncLotData(next);
      return next;
    });
  };

  const handlePartySelect = (id: string) => {
    setPartyId(id);
    const p = parties.find((item) => item.id === id);
    if (p) {
      setPartyName(p.partyName || ""); setPartyMobile(p.mobile || "");
      setPartyAddress(p.address || ""); setPartyGstin(p.gstin || "");
    } else {
      setPartyName(""); setPartyMobile(""); setPartyAddress(""); setPartyGstin("");
    }
    if (!editId) { setSelectedLotNos([]); setBundles([]); }
  };

  const selectedPrimaryLot = useMemo(() => {
    if (selectedLotNos.length === 0) return null;
    return drawerLotRows.find((l) => l.lotNo === selectedLotNos[0]) || null;
  }, [drawerLotRows, selectedLotNos]);

  const activeBundles = useMemo(() => bundles.filter((b) => b !== null), [bundles]);

  const totalIssueQty = useMemo(() => activeBundles.reduce((acc, b) => acc + (Number(b.issuedQty) || 0), 0), [activeBundles]);
  const totalPendingQty = useMemo(() => activeBundles.reduce((acc, b) => acc + (Number(b.pendingQty) || 0), 0), [activeBundles]);
  const totalReturnQty = useMemo(() => activeBundles.reduce((acc, b) => acc + (Number(b.returnQty) || 0), 0), [activeBundles]);
  const totalShortQty = useMemo(() => activeBundles.reduce((acc, b) => acc + (Number(b.shortQty) || 0), 0), [activeBundles]);

  const handlePrintShortRemark = (row: PfrBundleRow) => {
    if ((Number(row.shortQty) || 0) <= 0) {
      toast.error("Print only allowed for remark of short qty.");
      return;
    }
    const html = `
      <div style="font-family:Arial,sans-serif;padding:24px;max-width:520px;margin:0 auto;color:#0A0E1A;">
        <h2 style="text-align:center;margin:0 0 14px;font-size:16px;border-bottom:1px solid #cbd5e1;padding-bottom:8px;">
          SHORT QTY. REMARK SLIP [ PRE FINISHING RETURN ]
        </h2>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <tr><td style="padding:4px 0;color:#64748b;">PFR No.</td><td style="text-align:right;font-weight:bold;">${pfrNo || "-"}</td></tr>
          <tr><td style="padding:4px 0;color:#64748b;">Date</td><td style="text-align:right;font-weight:bold;">${returnDate || "-"}</td></tr>
          <tr><td style="padding:4px 0;color:#64748b;">Party</td><td style="text-align:right;font-weight:bold;">${partyName || "-"}</td></tr>
          <tr><td style="padding:4px 0;color:#64748b;">Process</td><td style="text-align:right;font-weight:bold;">${processName || "-"}</td></tr>
          <tr><td style="padding:4px 0;color:#64748b;">Lot No. / SKU</td><td style="text-align:right;font-weight:bold;">${row.lotNo || "-"} / ${row.productSku || "-"}</td></tr>
          <tr><td style="padding:4px 0;color:#64748b;">Bundle No.</td><td style="text-align:right;font-weight:bold;">${row.bundleNo || "-"}</td></tr>
          <tr><td style="padding:4px 0;color:#64748b;">Received Qty.</td><td style="text-align:right;font-weight:bold;">${Number(row.returnQty || 0)}</td></tr>
          <tr><td style="padding:4px 0;color:#dc2626;font-weight:bold;">Short Qty.</td><td style="text-align:right;color:#dc2626;font-weight:bold;">${Number(row.shortQty || 0)}</td></tr>
          <tr><td style="padding:4px 0;color:#64748b;">Remark</td><td style="text-align:right;font-weight:bold;">${row.remarks || "-"}</td></tr>
        </table>
      </div>`;
    printHtmlInIframe(html, `Short Qty Slip - ${row.bundleNo || ""}`);
  };

  const handleSave = async () => {
    if (!partyName.trim() && !partyId) {
      toast.error("Please select a Master / Party");
      setPartyDrawerOpen(true);
      return;
    }

    const lotsPayload: PfrLotEntry[] = selectedLotNos.map((ln) => {
      const lotMeta = drawerLotRows.find((r) => r.lotNo === ln);
      const lotBundles = activeBundles.filter((b) => b.lotNo === ln);
      return {
        lotNo: ln,
        productSku: lotMeta?.productSku || lotBundles[0]?.productSku || "",
        bundleCount: lotBundles.length,
        qty: lotBundles.reduce((s, b) => s + (Number(b.returnQty) || 0), 0),
      };
    });

    const payload = {
      pfrNo: pfrNo.trim(),
      returnDate: returnDate || todayIso(),
      worksiteType,
      processName: processName.trim(),
      processRate: Number(processRate) || 0,
      returnMode,
      sourceType: returnMode === "Scan" ? "By Scan" : "By Manual",
      lotNo: selectedLotNos[0] || activeBundles[0]?.lotNo || "",
      productSku: selectedPrimaryLot?.productSku || activeBundles[0]?.productSku || "",
      partyId: partyId || null,
      partyName: partyName.trim() || null,
      partyMobile: partyMobile.trim() || null,
      partyAddress: partyAddress.trim() || null,
      partyGstin: partyGstin.trim() || null,
      lots: lotsPayload,
      bundles: activeBundles,
      bundleCount: activeBundles.length,
      returnQty: totalReturnQty,
      shortQty: totalShortQty,
      totalAmount: totalReturnQty * (Number(processRate) || 0),
      remarks: "",
      preparedBy: preparedBy.trim(),
      checkedBy: checkedBy.trim(),
      status: "Open",
    };

    setSaving(true);
    try {
      if (editId) {
        await preFinishingReturnService.update(editId, payload);
        toast.success("Pre Finishing Return updated");
      } else {
        await preFinishingReturnService.create(payload);
        toast.success("Pre Finishing Return saved");
      }
      router.push(LIST_PATH);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save Pre Finishing Return");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editId) return;
    setSaving(true);
    try {
      await preFinishingReturnService.remove(editId);
      toast.success("Deleted Pre Finishing Return");
      setConfirmDeleteOpen(false);
      router.push(LIST_PATH);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
      setSaving(false);
    }
  };

  const partyDropdownOptions = useMemo(() => parties.map((p) => ({ value: p.id, label: p.partyName })), [parties]);
  const userDropdownOptions = useMemo(() => [
    { value: "", label: "Select .." },
    ...users.map((u) => ({ value: u.name, label: u.name })),
  ], [users]);

  const visibleDrawerLots = useMemo(() => {
    const q = drawerLotSearch.trim().toLowerCase();
    if (!q) return drawerLotRows;
    return drawerLotRows.filter((l) =>
      l.lotNo.toLowerCase().includes(q) ||
      l.productSku.toLowerCase().includes(q) ||
      l.pfiNo.toLowerCase().includes(q)
    );
  }, [drawerLotRows, drawerLotSearch]);

  return (
    <DashboardLayout fitViewport title="Return [ Pre Finishing ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* 1. Top Header */}
        <section className="shrink-0 min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="grid h-10 w-10 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <FileText className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 space-y-1">
                <h1 className="text-base min-[425px]:text-xl md:text-[22px] lg:text-[24px] font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Return [ Pre Finishing ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{worksiteType} • Pre Finishing Return</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto lg:ml-auto shrink-0">
              <button type="button" onClick={() => router.push(LIST_PATH)}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer min-h-[40px] sm:h-11 w-full sm:w-auto whitespace-nowrap">
                <ArrowLeft className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span>Back to List</span>
              </button>

              <div className="h-10 sm:h-11 px-2.5 sm:px-3.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-[11px] sm:text-sm flex items-center justify-center whitespace-nowrap select-all w-full sm:w-auto">
                {pfrNo || "PFR/2026-2027/1"}
              </div>

              <div className="col-span-2 sm:col-span-1 w-full sm:w-40">
                <DatePicker allowInput value={returnDate} onChange={(_, str) => setReturnDate(str || todayIso())} placeholder="YYYY-MM-DD" dateFormat="yyyy-MM-dd" className="w-full"
                  buttonClassName="h-10 sm:h-11 px-2.5 rounded-2xl text-xs sm:text-sm font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white" />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Sub-header: Process Name + Process Rate + Party Chip */}
        <section className="shrink-0 min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">Process Name</span>
                <input
                  type="text"
                  value={processName}
                  disabled
                  readOnly
                  placeholder="Process name"
                  aria-label="Process Name"
                  className="h-9 flex-1 sm:flex-none sm:w-44 min-w-0 px-3.5 text-xs font-semibold rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F3F1EC] dark:bg-[#12151c] text-slate-500 dark:text-slate-400 placeholder:text-slate-500 outline-none cursor-not-allowed"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">Process Rate</span>
                <input type="number" min={0} step="any" value={processRate}
                  onChange={(e) => setProcessRate(Number(e.target.value) || 0)}
                  className="h-9 w-28 sm:w-32 px-3.5 text-right font-mono text-xs font-semibold rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
              </div>
            </div>

            {/* Party Chip */}
            <button type="button" onClick={() => setPartyDrawerOpen((v) => !v)}
              className="w-full sm:w-auto sm:ml-auto grid grid-cols-2 sm:inline-flex sm:flex-wrap items-center gap-2 sm:gap-3 px-3 py-2 sm:py-1.5 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer shadow-xs">
              <div className="hidden sm:flex w-8 h-8 rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] items-center justify-center text-[#B88728] dark:text-[#E8C16D] shrink-0 overflow-hidden">
                {selectedPrimaryLot?.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={selectedPrimaryLot.imageUrl} alt="Product" className="w-full h-full object-cover" />
                ) : (
                  <Shirt className="w-4 h-4" />
                )}
              </div>
              {[
                { label: "SKU", value: selectedPrimaryLot?.productSku || "-" },
                { label: "Category", value: selectedPrimaryLot?.category || "-" },
                { label: "Ref. Party", value: selectedPrimaryLot?.partyName || "-" },
                { label: "Brand", value: "-" },
                { label: "Worksite", value: worksiteType },
              ].map(({ label, value }) => (
                <div key={label} className="text-left leading-tight hidden sm:block">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">{label}</div>
                  <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white sm:truncate sm:max-w-[100px]">{value}</div>
                </div>
              ))}
              <div className="hidden sm:block h-6 w-px bg-[#E8C16D]/30" />
              <div className="col-span-2 sm:col-span-1 text-left leading-tight">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Party</div>
                <div className="text-[11px] font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-2 sm:truncate sm:max-w-[140px]">
                  {partyName || "Select Party"}
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* 3. Main Content with Drawer */}
        <div className="relative flex-1 min-h-0 min-w-0 w-full overflow-hidden">
          <div className="h-full min-h-0 flex flex-col gap-3">
            {/* Size Details */}
            <section className="flex min-h-0 flex-1 flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
              <h2 className="mb-3 shrink-0 text-xs font-bold text-[#0A0E1A] dark:text-white">Size Details.</h2>

              <div className="min-h-0 flex-1 w-full overflow-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full text-left border-collapse min-w-[860px]">
                  <thead>
                    <tr className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-center w-12">No.</th>
                      <th className="py-2.5 px-3">Bundle No</th>
                      <th className="py-2.5 px-3 text-right"><span className="inline-flex items-center justify-end gap-1"><Calculator className="w-3 h-3" /><span>Issue Qty.</span></span></th>
                      <th className="py-2.5 px-3 text-right"><span className="inline-flex items-center justify-end gap-1"><Calculator className="w-3 h-3" /><span>Pending Qty.</span></span></th>
                      <th className="py-2.5 px-3 text-right"><span className="inline-flex items-center justify-end gap-1"><Calculator className="w-3 h-3" /><span>Received Qty.</span></span></th>
                      <th className="py-2.5 px-3 text-right"><span className="inline-flex items-center justify-end gap-1"><Calculator className="w-3 h-3" /><span>Short Qty.</span></span></th>
                      <th className="py-2.5 px-3">Remark</th>
                      {editId && <th className="py-2.5 px-2 w-10 text-center" />}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {loading ? (
                      <tr><td colSpan={editId ? 8 : 7} className="py-12 text-center text-slate-400">Loading bundles...</td></tr>
                    ) : bundles.length === 0 ? (
                      <tr>
                        <td colSpan={editId ? 8 : 7} className="py-14 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                              <ClipboardList className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-semibold">No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      bundles.map((row, idx) => (
                        <tr key={`${row.lotNo}-${row.bundleNo}-${idx}`} className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]">
                          <td className="py-2 px-3 text-center text-slate-500 font-mono">{idx + 1}</td>
                          <td className="py-2 px-3 font-mono font-semibold text-[#0A0E1A] dark:text-white">
                            <div>{row.bundleNo || "-"}</div>
                            <div className="text-[10px] text-slate-400">{row.lotNo} {row.pfiNo ? `• ${row.pfiNo}` : ""}</div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                            {Number(row.issuedQty ?? 0).toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-500 dark:text-slate-400">
                            {Number(row.pendingQty || 0).toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input type="number" min={0} step="any" value={row.returnQty} disabled
                              aria-label={`Received quantity for bundle ${row.bundleNo || idx + 1}`}
                              className="h-7 w-24 px-2 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-slate-100 dark:bg-[#171C28] text-slate-500 dark:text-slate-400 cursor-not-allowed" />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input type="number" min={0} step="any" value={row.shortQty}
                              onChange={(e) => { const val = Number(e.target.value) || 0; setBundles((prev) => prev.map((b, i) => i === idx ? { ...b, shortQty: val } : b)); }}
                              className="h-7 w-24 px-2 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                          </td>
                          <td className="py-2 px-3">
                            <input type="text" value={row.remarks || ""}
                              onChange={(e) => { const val = e.target.value; setBundles((prev) => prev.map((b, i) => i === idx ? { ...b, remarks: val } : b)); }}
                              placeholder="Enter remark"
                              className="h-7 w-full min-w-[110px] px-2 text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                          </td>
                          {editId && (
                            <td className="py-2 px-2 text-center">
                              <button type="button" onClick={() => handlePrintShortRemark(row)} title="Print short qty remark"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#B88728] dark:hover:text-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer">
                                <Printer className="w-4 h-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>

                  <tfoot>
                    <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                      <td colSpan={2} className="py-2 px-3">Total. {bundles.length}</td>
                      <td className="py-2 px-3 text-right font-mono"><span className="text-slate-400 mr-1 font-sans">Total.</span>{totalIssueQty.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-mono"><span className="text-slate-400 mr-1 font-sans">Total.</span>{totalPendingQty.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]"><span className="text-slate-400 mr-1 font-sans">Total.</span>{totalReturnQty.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-mono text-rose-500"><span className="text-slate-400 mr-1 font-sans">Total.</span>{totalShortQty.toFixed(2)}</td>
                      <td />
                      {editId && <td />}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* Footer Bar */}
            <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">Prepared By.</span>
                    <input type="text" value={preparedBy} onChange={(e) => setPreparedBy(e.target.value)}
                      className="h-9 w-40 sm:w-48 px-3.5 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">Checked By.</span>
                    <ThemeSelectDropdown value={checkedBy} onChange={setCheckedBy} options={userDropdownOptions} placeholder="Select .." usePortal className="w-44 sm:w-52"
                      buttonClassName="w-full justify-between h-9 px-3.5 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white" />
                  </div>
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  {editId && (
                    <button type="button" disabled={saving} onClick={() => setConfirmDeleteOpen(true)}
                      className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl sm:rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 cursor-pointer">
                      <Trash2 className="w-4 h-4" /><span>Delete</span>
                    </button>
                  )}
                  <button type="button" disabled={saving || loading} onClick={handleSave}
                    className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-60">
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving..." : editId ? "Update" : "Save"}</span>
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Backdrop */}
          <div className={`absolute inset-0 z-30 bg-black/10 dark:bg-black/60 backdrop-blur-sm transition-opacity duration-300 rounded-2xl sm:rounded-3xl ${partyDrawerOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
            onClick={() => setPartyDrawerOpen(false)} />

          {/* Slide-over Party Drawer */}
          <div className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-white/[0.08] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out overflow-hidden ${partyDrawerOpen ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"}`}>
            <div className="flex items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white tracking-tight whitespace-nowrap">Party Details</h2>
              <div className="flex items-center gap-1.5 sm:gap-2 ml-auto shrink-0">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">Worksite Type</span>
                <ThemeSelectDropdown value={worksiteType} onChange={setWorksiteType} options={WORKSITE_OPTIONS} usePortal className="w-24 sm:w-28"
                  buttonClassName="w-full justify-between h-8 px-2 sm:px-2.5 text-xs font-semibold rounded-lg border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#171C28] text-slate-900 dark:text-white" />
                <button type="button" onClick={() => setPartyDrawerOpen(false)} className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="px-4 sm:px-6 pb-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">Select Master</span>
                  <ThemeSelectDropdown value={partyId} onChange={handlePartySelect} options={partyDropdownOptions} placeholder="Select..." searchable searchPlaceholder="Search master..." usePortal className="flex-1 min-w-0"
                    buttonClassName="w-full justify-between h-8 px-3 text-xs font-semibold rounded-xl border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-900 dark:text-white" />
                  <button type="button" onClick={() => setLedgerModalOpen(true)} title="Add Master / Party"
                    className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] cursor-pointer shrink-0">
                    <UserPlus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-stretch gap-3">
                  <div className="w-20 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400 shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                  <div className="flex-1 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Name</div>
                      <div className="font-bold text-slate-900 dark:text-white truncate">{partyName || "-"}</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Mobile</div>
                      <div className="font-bold text-slate-900 dark:text-white truncate">{partyMobile || "-"}</div>
                    </div>
                    <div className="col-span-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Address</div>
                      <div className="font-semibold text-slate-900 dark:text-white line-clamp-2">{partyAddress || "-"}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Issued Lots from PreFinishingIssue */}
              {(partyId || partyName) && (
                <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3 space-y-2.5">
                  <div className="flex items-center justify-end gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input type="text" value={drawerLotSearch} onChange={(e) => setDrawerLotSearch(e.target.value)} placeholder="Global search..."
                        className="w-full h-8 pl-8 pr-3 text-xs rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-900 dark:text-white outline-none focus:border-[#E8C16D]" />
                    </div>
                    <div className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden">
                    <div className="max-h-64 overflow-y-auto custom-scrollbar">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FEFAEE] dark:bg-[#0F1626] border-b border-slate-200 dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] sticky top-0 z-10">
                            <th className="py-2 px-2.5 text-center w-10">No.</th>
                            <th className="py-2 px-2 text-center w-12">Select.</th>
                            <th className="py-2 px-2.5">Lot No.</th>
                            <th className="py-2 px-2.5">Process Name.</th>
                            <th className="py-2 px-2.5 text-right">Qty.</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                          {visibleDrawerLots.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-xs text-slate-400">No pending production targets</td>
                            </tr>
                          ) : (
                            visibleDrawerLots.map((l, idx) => {
                              const checked = selectedLotNos.includes(l.lotNo);
                              return (
                                <tr key={l.lotNo} onClick={() => handleToggleDrawerLot(l.lotNo)}
                                  className={`cursor-pointer transition-colors ${checked ? "bg-[#FFF9EC] dark:bg-[#1A160E]" : "hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.03]"}`}>
                                  <td className="py-2 px-2.5 text-center font-mono text-slate-500">{idx + 1}</td>
                                  <td className="py-2 px-2 text-center">
                                    <span className={`w-5 h-5 rounded-full border inline-flex items-center justify-center ${checked ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]" : "border-slate-300 dark:border-white/[0.25] text-slate-400"}`}>
                                      <Check className="w-3 h-3" />
                                    </span>
                                  </td>
                                  <td className="py-2 px-2.5">
                                    <div className="font-mono font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                      <span>{l.lotNo}</span>
                                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" />
                                    </div>
                                    <div className="text-[10px] font-mono text-slate-400 truncate max-w-[160px]">SKU. {l.productSku || "-"}</div>
                                  </td>
                                  <td className="py-2 px-2.5 text-slate-600 dark:text-slate-300 font-mono text-[11px]">{l.processName || "-"}</td>
                                  <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">{l.qty}</td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <LedgerBookModal
        isOpen={ledgerModalOpen}
        onClose={() => setLedgerModalOpen(false)}
        onPartyCreated={(newParty: Party) => {
          const formatted: CuttingPartyOption = {
            id: newParty.id, partyName: newParty.partyName, mobile: newParty.phone || "",
            address: [newParty.addressLine1, newParty.addressLine2, newParty.city, newParty.state].filter(Boolean).join(", "),
            gstin: newParty.gstin || "",
          };
          setParties((prev) => [...prev, formatted]);
          setPartyId(formatted.id); setPartyName(formatted.partyName);
          setPartyMobile(formatted.mobile); setPartyAddress(formatted.address);
          setPartyGstin(formatted.gstin); setLedgerModalOpen(false);
        }}
      />

      <DeleteConfirmModal
        open={confirmDeleteOpen}
        title="Delete Pre Finishing Return"
        itemLabel={pfrNo}
        loading={saving}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </DashboardLayout>
  );
}
