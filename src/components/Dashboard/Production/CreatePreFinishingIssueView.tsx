"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ClipboardList,
  FileText,
  Pencil,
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
import { CuttingLotOption, CuttingPartyOption } from "./services/cuttingOrder.service";
import {
  PreFinishingIssueRecord,
  PfiBundleRow,
  PfiLotEntry,
  PfiMaterialRow,
  PfiUserOption,
  StitchingReturnRecord,
  preFinishingIssueService,
} from "./services/preFinishingIssue.service";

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

function displayOrFallback(value?: string | null, fallback = "-"): string {
  const text = String(value ?? "").trim();
  if (!text || /^[\u00e2\u20ac\u201c\u201d\u2013-\u2015\u0093-\u0095\u00c3\u00a2\u201a\u00ac\u0082\u009d"']+$/u.test(text)) {
    return fallback;
  }
  return text;
}

const WORKSITE_OPTIONS = [
  { value: "In House", label: "In House" },
  { value: "Out Side", label: "Out Side" },
];

export default function CreatePreFinishingIssueView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");
  const modeParam = searchParams.get("mode") === "scan" ? "Scan" : "Manual";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Reference data from DB
  const [allIssues, setAllIssues] = useState<PreFinishingIssueRecord[]>([]);
  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [stitchingReturns, setStitchingReturns] = useState<StitchingReturnRecord[]>([]);
  const [cuttingOrders, setCuttingOrders] = useState<
    Array<{
      id: string;
      orderNo: string;
      lotNo: string;
      productSku: string;
      items: Array<Record<string, unknown>>;
      partyName?: string;
      status?: string;
    }>
  >([]);
  const [users, setUsers] = useState<PfiUserOption[]>([]);
  const [processOptions, setProcessOptions] = useState<string[]>([
    "Button Attach",
    "Button Hole",
    "Embroidery",
    "Printing",
    "Washing",
    "Ironing",
    "Folding",
    "Thread Cutting",
  ]);

  // Form fields
  const [pfiNo, setPfiNo] = useState("");
  const [issueDate, setIssueDate] = useState(todayIso());
  const [expDate, setExpDate] = useState("");
  const [worksiteType, setWorksiteType] = useState("In House");
  const [processName, setProcessName] = useState("");
  const [issueMode] = useState<"Manual" | "Scan">(modeParam);
  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGstin, setPartyGstin] = useState("");
  const [partyImageUrl, setPartyImageUrl] = useState("");
  const [selectedLotNos, setSelectedLotNos] = useState<string[]>([]);
  const [bundles, setBundles] = useState<PfiBundleRow[]>([]);
  const [materials, setMaterials] = useState<PfiMaterialRow[]>([]);
  const [preparedBy, setPreparedBy] = useState("");
  const [issueBy, setIssueBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");

  // UI controls
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [drawerLotSearch, setDrawerLotSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [processModalOpen, setProcessModalOpen] = useState(false);

  // Dedicated portal container appended directly to document.body
  const portalRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = document.createElement("div");
    el.id = "pfi-process-modal-portal";
    document.body.appendChild(el);
    portalRef.current = el;
    return () => { document.body.removeChild(el); };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await preFinishingIssueService.getAll();
      setAllIssues(Array.isArray(res.issues) ? res.issues : []);
      setParties(Array.isArray(res.parties) ? res.parties : []);
      setLots(Array.isArray(res.lots) ? res.lots : []);
      setStitchingReturns(Array.isArray(res.stitchingReturns) ? res.stitchingReturns : []);
      setCuttingOrders(Array.isArray(res.cuttingOrders) ? res.cuttingOrders : []);
      setUsers(Array.isArray(res.users) ? res.users : []);
      if (Array.isArray(res.processOptions) && res.processOptions.length > 0) {
        setProcessOptions(res.processOptions);
      }

      if (editId) {
        const found = (res.issues || []).find((i: PreFinishingIssueRecord) => i.id === editId);
        if (!found) {
          toast.error("Pre Finishing Issue record not found");
          router.push("/dashboard/production/in-house/pre-finishing/issue");
          return;
        }
        setPfiNo(found.pfiNo || "");
        setIssueDate(toIsoDate(found.issueDate) || todayIso());
        setExpDate(toIsoDate(found.expDate));
        setWorksiteType(found.worksiteType || "In House");
        setProcessName(found.processName || "");
        setPartyId(found.partyId || "");
        setPartyName(found.partyName || "");
        setPartyMobile(found.partyMobile || "");
        setPartyAddress(found.partyAddress || "");
        setPartyGstin(found.partyGstin || "");
        const lotList = Array.isArray(found.lots)
          ? found.lots.map((l) => l.lotNo).filter(Boolean)
          : found.lotNo ? [found.lotNo] : [];
        setSelectedLotNos(lotList);
        setBundles(
          Array.isArray(found.bundles)
            ? found.bundles.map((b) => ({
                ...b,
                selected: b.selected !== false,
                bundleQty: b.bundleQty ?? b.qty ?? 0,
                pendingQty: b.pendingQty ?? 0,
                availableQty: b.availableQty ?? b.qty ?? 0,
              }))
            : []
        );
        setMaterials(Array.isArray(found.materials) ? found.materials : []);
        setPreparedBy(found.preparedBy || res.preparedBy || "");
        setIssueBy(found.issueBy || "");
        setCheckedBy(found.checkedBy || "");
        setPartyDrawerOpen(false);
      } else {
        setPfiNo(res.nextPfiNo || "");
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

  // Already-issued qty per (lotNo + bundleNo), excluding current record if editing
  const issuedQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const iss of allIssues) {
      if (editId && iss.id === editId) continue;
      for (const b of iss.bundles || []) {
        const key = `${String(b.lotNo || "").trim()}::${String(b.bundleNo || "").trim()}`;
        map.set(key, (map.get(key) || 0) + (Number(b.qty) || 0));
      }
    }
    return map;
  }, [allIssues, editId]);

  // Available lot rows from StitchingReturn + ProductionTarget
  const drawerLotRows = useMemo(() => {
    const lotMap = new Map<
      string,
      { lotNo: string; productSku: string; category: string; partyName: string; imageUrl?: string | null; source: string; qty: number }
    >();

    for (const spr of stitchingReturns) {
      const sprLots =
        Array.isArray(spr.lots) && spr.lots.length > 0
          ? spr.lots
          : spr.lotNo ? [{ lotNo: spr.lotNo, productSku: spr.productSku }] : [];
      for (const sl of sprLots) {
        if (!sl.lotNo) continue;
        const pt = lots.find((l) => l.lotNo === sl.lotNo);
        const existing = lotMap.get(sl.lotNo);
        const lotQtyFromBundles = (spr.bundles || [])
          .filter((b) => (b.lotNo || spr.lotNo) === sl.lotNo)
          .reduce((s, b) => s + (Number(b.returnQty) || Number(b.qty) || 0), 0);
        const addQty = lotQtyFromBundles > 0 ? lotQtyFromBundles : Number(spr.returnQty) || 0;
        if (existing) {
          existing.qty += addQty;
        } else {
          lotMap.set(sl.lotNo, {
            lotNo: sl.lotNo,
            productSku: sl.productSku || pt?.productSku || "",
            category: pt?.category || "-",
            partyName: pt?.partyName || "-",
            imageUrl: pt?.imageUrl,
            source: "Stitching",
            qty: addQty,
          });
        }
      }
    }

    for (const pt of lots) {
      if (!pt.lotNo || lotMap.has(pt.lotNo)) continue;
      lotMap.set(pt.lotNo, {
        lotNo: pt.lotNo,
        productSku: pt.productSku || "",
        category: pt.category || "-",
        partyName: pt.partyName || "-",
        imageUrl: pt.imageUrl,
        source: "Production",
        qty: Number(pt.totalQty) || 0,
      });
    }

    return Array.from(lotMap.values());
  }, [stitchingReturns, lots]);

  // Build bundles & materials for selected lots
  const syncLotData = useCallback((lotList: string[]) => {
    const lotSet = new Set(lotList);
    const nextBundles: PfiBundleRow[] = [];

    for (const spr of stitchingReturns) {
      for (const b of spr.bundles || []) {
        const bLot = String(b.lotNo || spr.lotNo || "").trim();
        if (!lotSet.has(bLot)) continue;
        const bNo = String(b.bundleNo || "").trim();
        const bQty = Number(b.returnQty || b.qty || 0);
        const alreadyIssued = issuedQtyMap.get(`${bLot}::${bNo}`) || 0;
        const avail = Math.max(0, bQty - alreadyIssued);
        nextBundles.push({
          selected: true,
          bundleNo: bNo,
          lotNo: bLot,
          productSku: String(b.productSku || spr.productSku || ""),
          size: String(b.size || ""),
          bundleQty: bQty,
          pendingQty: alreadyIssued,
          availableQty: avail,
          qty: avail,
          sprNo: spr.sprNo,
          remarks: b.remarks || "",
        });
      }
    }
    setBundles(nextBundles);

    // Pull material estimates from cutting orders
    const nextMaterials: PfiMaterialRow[] = [];
    for (const co of cuttingOrders) {
      if (!lotSet.has(co.lotNo)) continue;
      for (const it of co.items || []) {
        nextMaterials.push({
          materialSku: String((it as Record<string, unknown>).materialName || (it as Record<string, unknown>).materialSku || "-"),
          width: (it as Record<string, unknown>).width !== undefined ? Number((it as Record<string, unknown>).width) : "-",
          gsm: (it as Record<string, unknown>).gsm !== undefined ? Number((it as Record<string, unknown>).gsm) : "-",
          avgConsumptionQty: Number((it as Record<string, unknown>).avgConsumption || 0),
          totalIssueQty: Number((it as Record<string, unknown>).issueQty || 0),
          requiredQty: Number((it as Record<string, unknown>).requiredQty || (it as Record<string, unknown>).quantity || 0),
          partyAvailableStock: Number((it as Record<string, unknown>).partyAvailableStock || 0),
          realStock: Number((it as Record<string, unknown>).realStock || 0),
          availableStock: Number((it as Record<string, unknown>).availableStock || 0),
        });
      }
    }
    setMaterials(nextMaterials);
  }, [cuttingOrders, stitchingReturns, issuedQtyMap]);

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
      setPartyName(p.partyName || "");
      setPartyMobile(p.mobile || "");
      setPartyAddress(p.address || "");
      setPartyGstin(p.gstin || "");
    } else {
      setPartyName(""); setPartyMobile(""); setPartyAddress(""); setPartyGstin(""); setPartyImageUrl("");
    }
  };

  const selectedPrimaryLot = useMemo(() => {
    if (selectedLotNos.length === 0) return null;
    return drawerLotRows.find((l) => l.lotNo === selectedLotNos[0]) || null;
  }, [drawerLotRows, selectedLotNos]);

  const activeBundles = useMemo(() => bundles.filter((b) => b.selected !== false), [bundles]);
  const totalQty = useMemo(() => activeBundles.reduce((acc, b) => acc + (Number(b.qty) || 0), 0), [activeBundles]);
  const allSelected = bundles.length > 0 && bundles.every((b) => b.selected !== false);

  const handleSave = async () => {
    if (!partyName.trim() && !partyId) {
      toast.error("Please select a Master / Party");
      setPartyDrawerOpen(true);
      return;
    }

    const lotsPayload: PfiLotEntry[] = selectedLotNos.map((ln) => {
      const lotMeta = drawerLotRows.find((r) => r.lotNo === ln);
      const lotBundles = activeBundles.filter((b) => b.lotNo === ln);
      return {
        lotNo: ln,
        productSku: lotMeta?.productSku || lotBundles[0]?.productSku || "",
        bundleCount: lotBundles.length,
        qty: lotBundles.reduce((s, b) => s + (Number(b.qty) || 0), 0),
      };
    });

    const payload = {
      pfiNo: pfiNo.trim(),
      issueDate: issueDate || todayIso(),
      expDate: expDate || null,
      worksiteType,
      processName: processName.trim() || "",
      issueMode,
      sourceType: "By Manual",
      lotNo: selectedLotNos[0] || activeBundles[0]?.lotNo || "",
      productSku: selectedPrimaryLot?.productSku || activeBundles[0]?.productSku || "",
      partyId: partyId || null,
      partyName: partyName.trim() || null,
      partyMobile: partyMobile.trim() || null,
      partyAddress: partyAddress.trim() || null,
      partyGstin: partyGstin.trim() || null,
      lots: lotsPayload,
      bundles: activeBundles,
      materials,
      bundleCount: activeBundles.length,
      qty: totalQty,
      remarks: "",
      preparedBy: preparedBy.trim(),
      issueBy: issueBy.trim(),
      checkedBy: checkedBy.trim(),
      status: "Open",
    };

    setSaving(true);
    try {
      if (editId) {
        await preFinishingIssueService.update(editId, payload);
        toast.success("Pre Finishing Issue updated");
      } else {
        await preFinishingIssueService.create(payload);
        toast.success("Pre Finishing Issue saved");
      }
      router.push("/dashboard/production/in-house/pre-finishing/issue");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save Pre Finishing Issue");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editId) return;
    setSaving(true);
    try {
      await preFinishingIssueService.remove(editId);
      toast.success("Deleted Pre Finishing Issue");
      setConfirmDeleteOpen(false);
      router.push("/dashboard/production/in-house/pre-finishing/issue");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
      setSaving(false);
    }
  };

  const processDropdownOptions = useMemo(() => [
    { value: "", label: "Select..." },
    ...processOptions.map((p) => ({ value: p, label: p })),
  ], [processOptions]);

  const partyDropdownOptions = useMemo(() => parties.map((p) => ({ value: p.id, label: p.partyName })), [parties]);

  const userDropdownOptions = useMemo(() => [
    { value: "", label: "Select ..." },
    ...users.map((u) => ({ value: u.name, label: u.name })),
  ], [users]);

  const visibleDrawerLots = useMemo(() => {
    const q = drawerLotSearch.trim().toLowerCase();
    if (!q) return drawerLotRows;
    return drawerLotRows.filter((l) => l.lotNo.toLowerCase().includes(q) || l.productSku.toLowerCase().includes(q));
  }, [drawerLotRows, drawerLotSearch]);

  // Format issue date as "DD-Mon-YYYY"
  const formattedIssueDate = useMemo(() => {
    if (!issueDate) return "Date";
    const d = new Date(issueDate);
    if (Number.isNaN(d.getTime())) return issueDate;
    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}-${months[d.getMonth()]}-${d.getFullYear()}`;
  }, [issueDate]);

  return (
    <DashboardLayout title="Issue [ Pre Finishing ]">
      {/* Process Select Modal - rendered via dedicated portal container on document.body */}
      {processModalOpen && portalRef.current && createPortal(
        <div
          onClick={() => setProcessModalOpen(false)}
          style={{
            position: "fixed",
            top: 0, left: 0, right: 0, bottom: 0,
            zIndex: 99999,
            backgroundColor: "rgba(0,0,0,0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#1a1d2e",
              borderRadius: "16px",
              border: "1px solid rgba(255,255,255,0.12)",
              boxShadow: "0 24px 48px rgba(0,0,0,0.6)",
              width: "100%",
              maxWidth: "420px",
              overflow: "hidden",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
              <span style={{ fontSize: "15px", fontWeight: 800, color: "#fff" }}>Select Process</span>
              <button type="button" data-action="read" onClick={() => setProcessModalOpen(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8", display: "flex", padding: "4px" }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: "16px 20px 20px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#cbd5e1", marginBottom: "10px" }}>Select Process</div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 14px", height: "40px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.15)", background: "#0d1017", marginBottom: "6px" }}>
                <span style={{ fontSize: "14px", color: processName ? "#fff" : "#64748b", fontWeight: 500 }}>{processName || "Select..."}</span>
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="#64748b" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
              </div>
              <div style={{ borderRadius: "10px", border: "1px solid rgba(255,255,255,0.1)", overflow: "hidden" }}>
                {processDropdownOptions.filter((o) => o.value !== "").map((opt, i, arr) => (
                  <button key={opt.value} type="button" data-action="read"
                    onClick={() => { setProcessName(opt.value); setProcessModalOpen(false); }}
                    style={{ display: "block", width: "100%", textAlign: "left", padding: "11px 16px", fontSize: "14px", fontWeight: processName === opt.value ? 600 : 400, background: processName === opt.value ? "rgba(232,193,109,0.15)" : "#0d1017", color: processName === opt.value ? "#E8C16D" : "#e2e8f0", border: "none", borderBottom: i < arr.length - 1 ? "1px solid rgba(255,255,255,0.06)" : "none", cursor: "pointer" }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>,
        portalRef.current
      )}
      <div className="space-y-4 font-sans min-w-0 w-full">
        {/* "" Top Header Bar "" */}
        <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/pre-finishing/issue")}
                className="grid h-9 w-9 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] text-slate-600 dark:text-slate-300 cursor-pointer shrink-0 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h1 className="text-base min-[425px]:text-xl md:text-[22px] lg:text-[24px] font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                Issue [ Pre Finishing ]
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <div className="h-9 px-3.5 rounded-xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-xs flex items-center whitespace-nowrap select-all">
                {pfiNo || "PFI/2026-2027/1"}
              </div>
              <DatePicker
                allowInput
                value={issueDate}
                onChange={(_, str) => setIssueDate(str || todayIso())}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-auto"
                buttonClassName="h-9 px-3.5 rounded-xl text-xs font-semibold border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>
          </div>
        </section>

        {/* "" Second Bar: Process + Product info chip "" */}
        <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Process selector - opens modal */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 whitespace-nowrap">Process</span>
              <button
                type="button"
                data-action="read"
                onClick={() => setProcessModalOpen(true)}
                className="inline-flex items-center justify-between gap-2 h-9 px-3.5 w-36 sm:w-44 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition-colors"
              >
                <span className={processName ? "text-[#0A0E1A] dark:text-white" : "text-slate-400"}>
                  {processName || "Select..."}
                </span>
                <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>

            {/* Product info chip */}
            <button
              type="button"
              onClick={() => setPartyDrawerOpen((v) => !v)}
              className="flex items-center gap-2 sm:gap-3 ml-auto px-2.5 sm:px-3.5 py-1.5 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] hover:bg-[#FFF3D6] dark:hover:bg-[#1F1A0E] transition-all cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] flex items-center justify-center overflow-hidden shrink-0 text-slate-400">
                {selectedPrimaryLot?.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={selectedPrimaryLot.imageUrl} alt="Product" className="w-full h-full object-cover" />
                ) : (
                  <Shirt className="w-4 h-4" />
                )}
              </div>
              {[
                { label: "SKU", value: displayOrFallback(selectedPrimaryLot?.productSku) },
                { label: "Category", value: displayOrFallback(selectedPrimaryLot?.category) },
                { label: "Ref Party", value: displayOrFallback(selectedPrimaryLot?.partyName) },
                { label: "Brand", value: "-" },
                { label: "Worksite", value: worksiteType },
              ].map(({ label, value }) => (
                <div key={label} className="text-left leading-tight hidden sm:block">
                  <div className="text-[9px] text-slate-500 dark:text-slate-400">{label}</div>
                  <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white truncate max-w-[80px]">{value}</div>
                </div>
              ))}
              <div className="text-left leading-tight">
                <div className="text-[9px] text-slate-500 dark:text-slate-400">Party</div>
                <div className="text-[11px] font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-2 truncate max-w-[100px] sm:max-w-[140px]">
                  {displayOrFallback(partyName, "Select Party")}
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* "" Main Content with Slide-over Drawer "" */}
        <div className={`relative min-w-0 w-full overflow-x-clip ${partyDrawerOpen ? "min-h-[calc(100vh-235px)] sm:min-h-[580px]" : ""}`}>
          <div className="space-y-4">

            {/* Card 1: Size Details */}
            <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm space-y-3">
              <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">Size Details.</h2>

              <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-center w-12">No.</th>
                      <th className="py-2.5 px-2.5 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={(e) => setBundles((prev) => prev.map((b) => ({ ...b, selected: e.target.checked })))}
                          className="rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                        />
                      </th>
                      <th className="py-2.5 px-3">Bundle No.</th>
                      <th className="py-2.5 px-3 text-right">Bundle Qty.</th>
                      <th className="py-2.5 px-3 text-right">Pending Qty.</th>
                      <th className="py-2.5 px-3 text-right">
                        <span className="inline-flex items-center justify-end gap-1">
                          <Pencil className="w-3 h-3" />
                          <span>Pre-Finishing Qty.</span>
                        </span>
                      </th>
                      <th className="py-2.5 px-3">Remark.</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {loading ? (
                      <tr><td colSpan={7} className="py-12 text-center text-slate-400">Loading bundles...</td></tr>
                    ) : bundles.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-14 text-center">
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
                          <td className="py-2 px-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={row.selected !== false}
                              onChange={(e) => setBundles((prev) => prev.map((b, i) => i === idx ? { ...b, selected: e.target.checked } : b))}
                              className="rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold text-[#0A0E1A] dark:text-white">
                            <div>{row.bundleNo || "-"}</div>
                            <div className="text-[10px] text-slate-400">{row.lotNo} {row.size ? `* ${row.size}` : ""}</div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                            {Number(row.bundleQty ?? row.qty ?? 0).toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-500 dark:text-slate-400">
                            {Number(row.pendingQty || 0).toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={row.qty}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setBundles((prev) => prev.map((b, i) => i === idx ? { ...b, qty: val } : b));
                              }}
                              className="h-7 w-24 px-2 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.remarks || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBundles((prev) => prev.map((b, i) => i === idx ? { ...b, remarks: val } : b));
                              }}
                              placeholder="Remark..."
                              className="h-7 w-full min-w-[110px] px-2 text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>

                  <tfoot>
                    <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-sm font-bold text-[#0A0E1A] dark:text-white">
                      <td colSpan={5} className="py-2 px-3 text-right text-slate-500">Sum.</td>
                      <td className="py-2 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                        {totalQty.toFixed(2)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* Card 2: Required Material Estimate */}
            <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm space-y-3">
              <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">Required Material Estimate.</h2>

              <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full text-left border-collapse min-w-[1000px]">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-center w-12">No.</th>
                      <th className="py-2.5 px-3">Material SKU.</th>
                      <th className="py-2.5 px-3 text-right">Width.</th>
                      <th className="py-2.5 px-3 text-right">GSM.</th>
                      <th className="py-2.5 px-3 text-right">Avg Consumption Qty.</th>
                      <th className="py-2.5 px-3 text-right">Total Issue Qty.</th>
                      <th className="py-2.5 px-3 text-right">Required Qty.</th>
                      <th className="py-2.5 px-3 text-right">Party Available Stock.</th>
                      <th className="py-2.5 px-3 text-right">Real Stock.</th>
                      <th className="py-2.5 px-3 text-right">Available Stock.</th>
                      {editId && <th className="py-2.5 px-3 text-right">Issue Qty.</th>}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {materials.length === 0 ? (
                      <tr>
                        <td colSpan={editId ? 11 : 10} className="py-12 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                              <ClipboardList className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-semibold">Order Record Not Found</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      materials.map((m, idx) => (
                        <tr key={`mat-${idx}`} className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]">
                          <td className="py-2 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                          <td className="py-2 px-3 font-semibold text-[#0A0E1A] dark:text-white">{m.materialSku}</td>
                          <td className="py-2 px-3 text-right font-mono">{m.width ?? "-"}</td>
                          <td className="py-2 px-3 text-right font-mono">{m.gsm ?? "-"}</td>
                          <td className="py-2 px-3 text-right font-mono">{Number(m.avgConsumptionQty || 0).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-mono">{Number(m.totalIssueQty || 0).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-mono">{Number(m.requiredQty || 0).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-mono">{Number(m.partyAvailableStock || 0).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-mono">{Number(m.realStock || 0).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-mono">{Number(m.availableStock || 0).toFixed(2)}</td>
                          {editId && (
                            <td className="py-2 px-3 text-right">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={m.issueQty ?? 0}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setMaterials((prev) => prev.map((row, i) => i === idx ? { ...row, issueQty: val } : row));
                                }}
                                className="h-7 w-24 px-2 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Footer Bar */}
            <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">Prepared By.</span>
                    <input
                      type="text"
                      value={preparedBy}
                      onChange={(e) => setPreparedBy(e.target.value)}
                      className="h-9 w-36 sm:w-44 px-3.5 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">Issue By.</span>
                    <ThemeSelectDropdown
                      value={issueBy}
                      onChange={setIssueBy}
                      options={userDropdownOptions}
                      placeholder="Select .."
                      usePortal
                      className="w-40 sm:w-48"
                      buttonClassName="w-full justify-between h-9 px-3.5 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">Checked By.</span>
                    <ThemeSelectDropdown
                      value={checkedBy}
                      onChange={setCheckedBy}
                      options={userDropdownOptions}
                      placeholder="Select .."
                      usePortal
                      className="w-40 sm:w-48"
                      buttonClassName="w-full justify-between h-9 px-3.5 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">Exp. Required Date.</span>
                    <div className="w-40 sm:w-44">
                      <DatePicker
                        allowInput
                        value={expDate}
                        onChange={(_, str) => setExpDate(str || "")}
                        placeholder="Date & Time"
                        dateFormat="yyyy-MM-dd"
                        className="w-full"
                        buttonClassName="h-9 px-3.5 rounded-full text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  {editId && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmDeleteOpen(true)}
                      className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl sm:rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving || loading}
                    onClick={handleSave}
                    className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving..." : editId ? "Update" : "Save"}</span>
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* "" Backdrop "" */}
          <div
            className={`absolute inset-0 z-30 bg-black/10 dark:bg-black/60 backdrop-blur-sm transition-opacity duration-300 rounded-2xl sm:rounded-3xl ${
              partyDrawerOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
            onClick={() => setPartyDrawerOpen(false)}
          />

          {/* "" Slide-over Party Details Drawer "" */}
          <div
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-white/[0.08] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out overflow-hidden ${
              partyDrawerOpen ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"
            }`}
          >
            {/* Drawer header */}
            <div className="flex items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white tracking-tight whitespace-nowrap">
                Party Details
              </h2>
              <div className="flex items-center gap-1.5 sm:gap-2 ml-auto shrink-0">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">Worksite Type</span>
                <ThemeSelectDropdown
                  value={worksiteType}
                  onChange={setWorksiteType}
                  options={WORKSITE_OPTIONS}
                  usePortal
                  className="w-24 sm:w-28"
                  buttonClassName="w-full justify-between h-8 px-2 sm:px-2.5 text-xs font-semibold rounded-lg border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#171C28] text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setPartyDrawerOpen(false)}
                  className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Drawer body */}
            <div className="px-4 sm:px-6 pb-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              {/* Select Master */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">Select Master</span>
                  <ThemeSelectDropdown
                    value={partyId}
                    onChange={handlePartySelect}
                    options={partyDropdownOptions}
                    placeholder="Select..."
                    searchable
                    searchPlaceholder="Search master..."
                    usePortal
                    className="flex-1 min-w-0"
                    buttonClassName="w-full justify-between h-8 px-3 text-xs font-semibold rounded-xl border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setLedgerModalOpen(true)}
                    title="Add Master / Party"
                    className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Party card */}
                <div className="flex items-stretch gap-3">
                  <div className="w-20 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400 overflow-hidden shrink-0">
                    {partyImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={partyImageUrl} alt={partyName} className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-6 h-6" />
                    )}
                  </div>
                  <div className="flex-1 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Name</div>
                      <div className="font-bold text-slate-900 dark:text-white truncate">{displayOrFallback(partyName)}</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Mobile</div>
                      <div className="font-bold text-slate-900 dark:text-white truncate">{displayOrFallback(partyMobile)}</div>
                    </div>
                    <div className="col-span-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Address</div>
                      <div className="font-semibold text-slate-900 dark:text-white line-clamp-2">{displayOrFallback(partyAddress)}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Lots table (shown after party selected) */}
              {(partyId || partyName) && (
                <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3 space-y-2.5">
                  <div className="flex items-center justify-end gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={drawerLotSearch}
                        onChange={(e) => setDrawerLotSearch(e.target.value)}
                        placeholder="Global search..."
                        className="w-full h-8 pl-8 pr-3 text-xs rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-900 dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                    <div className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden">
                    <div className="max-h-64 overflow-y-auto custom-scrollbar">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FEFAEE] dark:bg-[#0F1626] border-b border-slate-200 dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] sticky top-0 z-10">
                            <th className="py-2 px-2.5 text-center w-10">No.</th>
                            <th className="py-2 px-2 text-center w-12">Select.</th>
                            <th className="py-2 px-2.5">Lot No.</th>
                            <th className="py-2 px-2.5">Source.</th>
                            <th className="py-2 px-2.5 text-right">Total Lot PCS.</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                          {visibleDrawerLots.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-xs text-slate-400">No lots available</td>
                            </tr>
                          ) : (
                            visibleDrawerLots.map((l, idx) => {
                              const checked = selectedLotNos.includes(l.lotNo);
                              return (
                                <tr
                                  key={l.lotNo}
                                  onClick={() => handleToggleDrawerLot(l.lotNo)}
                                  className={`cursor-pointer transition-colors ${checked ? "bg-[#FFF9EC] dark:bg-[#1A160E]" : "hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.03]"}`}
                                >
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
                                    <div className="text-[10px] font-mono text-slate-400 truncate max-w-[170px]">
                                      SKU. {l.productSku || "-"}
                                    </div>
                                  </td>
                                  <td className="py-2 px-2.5 text-slate-600 dark:text-slate-300">{l.source}</td>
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
            id: newParty.id,
            partyName: newParty.partyName,
            mobile: newParty.phone || "",
            address: [newParty.addressLine1, newParty.addressLine2, newParty.city, newParty.state].filter(Boolean).join(", "),
            gstin: newParty.gstin || "",
          };
          setParties((prev) => [...prev, formatted]);
          setPartyId(formatted.id);
          setPartyName(formatted.partyName);
          setPartyMobile(formatted.mobile);
          setPartyAddress(formatted.address);
          setPartyGstin(formatted.gstin);
          setLedgerModalOpen(false);
        }}
      />

      <DeleteConfirmModal
        open={confirmDeleteOpen}
        title="Delete Pre Finishing Issue"
        itemLabel={pfiNo}
        loading={saving}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </DashboardLayout>
  );
}
