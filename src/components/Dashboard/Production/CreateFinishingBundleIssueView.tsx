"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ClipboardList,
  Plus,
  Printer,
  ScanLine,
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
  FinishingBundleIssueRecord,
  finishingBundleIssueService,
} from "./services/finishingBundleIssue.service";
import {
  PfiBundleRow,
  PfiLotEntry,
  PfiMaterialRow,
  PfiUserOption,
  StitchingReturnRecord,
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

export default function CreateFinishingBundleIssueView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");
  const modeParam = searchParams.get("mode") === "scan" ? "Scan" : "Manual";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Reference data from DB
  const [allIssues, setAllIssues] = useState<FinishingBundleIssueRecord[]>([]);
  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [preFinishingReturns, setPreFinishingReturns] = useState<StitchingReturnRecord[]>([]);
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
  const [fpiNo, setFpiNo] = useState("");
  const [issueDate, setIssueDate] = useState(todayIso());
  const [expDate, setExpDate] = useState("");
  const [worksiteType, setWorksiteType] = useState("In House");
  const [processName, setProcessName] = useState("");
  const [issueMode, setIssueMode] = useState<"Manual" | "Scan">(modeParam);
  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGstin, setPartyGstin] = useState("");
  const [partyImageUrl, setPartyImageUrl] = useState("");
  const [selectedLotNos, setSelectedLotNos] = useState<string[]>([]);
  const [bundles, setBundles] = useState<PfiBundleRow[]>([]);
  const [appliedSizes, setAppliedSizes] = useState<string[]>([]);
  const [materials, setMaterials] = useState<PfiMaterialRow[]>([]);
  const [preparedBy, setPreparedBy] = useState("");
  const [issueBy, setIssueBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");

  // UI controls
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [drawerLotSearch, setDrawerLotSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [processModalOpen, setProcessModalOpen] = useState(false);
  const [processDraft, setProcessDraft] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await finishingBundleIssueService.getAll();
      setAllIssues(Array.isArray(res.issues) ? res.issues : []);
      setParties(Array.isArray(res.parties) ? res.parties : []);
      setLots(Array.isArray(res.lots) ? res.lots : []);
      setPreFinishingReturns(Array.isArray(res.preFinishingReturns) ? res.preFinishingReturns : []);
      setCuttingOrders(Array.isArray(res.cuttingOrders) ? res.cuttingOrders : []);
      setUsers(Array.isArray(res.users) ? res.users : []);
      if (Array.isArray(res.processOptions) && res.processOptions.length > 0) {
        setProcessOptions(res.processOptions);
      }

      if (editId) {
        const found = (res.issues || []).find((i: FinishingBundleIssueRecord) => i.id === editId);
        if (!found) {
          toast.error("Finishing Bundle Issue record not found");
          router.push("/dashboard/production/in-house/finishing/issue/bundle-wise");
          return;
        }
        setFpiNo(found.fpiNo || "");
        setIssueDate(toIsoDate(found.issueDate) || todayIso());
        setExpDate(toIsoDate(found.expDate));
        setWorksiteType(found.worksiteType || "In House");
        setProcessName(found.processName || "");
        setIssueMode(found.issueMode?.toLowerCase() === "scan" || found.sourceType?.toLowerCase().includes("scan") ? "Scan" : "Manual");
        setPartyId(found.partyId || "");
        setPartyName(found.partyName || "");
        setPartyMobile(found.partyMobile || "");
        setPartyAddress(found.partyAddress || "");
        setPartyGstin(found.partyGstin || "");
        const lotList = Array.isArray(found.lots)
          ? found.lots.map((l) => l.lotNo).filter(Boolean)
          : found.lotNo ? [found.lotNo] : [];
        setSelectedLotNos(lotList);
        const savedBundles = Array.isArray(found.bundles)
          ? found.bundles.map((b) => ({
                ...b,
                selected: b.selected !== false,
                bundleQty: b.bundleQty ?? b.qty ?? 0,
                pendingQty: b.pendingQty ?? 0,
                availableQty: b.availableQty ?? b.qty ?? 0,
              }))
          : [];
        setBundles(savedBundles);
        setAppliedSizes(Array.from(new Set(savedBundles
          .filter((bundle) => bundle.selected !== false)
          .map((bundle) => String(bundle.size || "-").trim() || "-"))));
        setMaterials(Array.isArray(found.materials) ? found.materials : []);
        setPreparedBy(found.preparedBy || res.preparedBy || "");
        setIssueBy(found.issueBy || "");
        setCheckedBy(found.checkedBy || "");
        setPartyDrawerOpen(false);
      } else {
        setFpiNo(res.nextFpiNo || "");
        setPreparedBy(res.preparedBy || "");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load form data");
    } finally {
      setLoading(false);
    }
  }, [editId, router]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- loadData synchronizes the form with API data.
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
        const key = `${String(b.lotNo || "").trim()}::${String(b.bundleNo || "").trim()}::${String(b.sprNo || "").trim()}`;
        map.set(key, (map.get(key) || 0) + (Number(b.qty) || 0));
      }
    }
    return map;
  }, [allIssues, editId]);

  // Available lot rows from Pre Finishing returns + ProductionTarget
  const drawerLotRows = useMemo(() => {
    const lotMap = new Map<
      string,
      { lotNo: string; productSku: string; category: string; partyName: string; imageUrl?: string | null; source: string; qty: number }
    >();

    for (const spr of preFinishingReturns) {
      if (partyId && spr.partyId && spr.partyId !== partyId) continue;
      if (partyName && !spr.partyId && spr.partyName && spr.partyName !== partyName) continue;
      if (spr.worksiteType && spr.worksiteType !== worksiteType) continue;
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
            partyName: spr.partyName || pt?.partyName || "-",
            imageUrl: pt?.imageUrl,
            source: "Pre Finishing",
            qty: addQty,
          });
        }
      }
    }

    return Array.from(lotMap.values());
  }, [preFinishingReturns, lots, partyId, partyName, worksiteType]);

  // Build bundles & materials for selected lots
  const syncLotData = useCallback((lotList: string[]) => {
    const lotSet = new Set(lotList);
    const nextBundles: PfiBundleRow[] = [];

    for (const spr of preFinishingReturns) {
      if (partyId && spr.partyId && spr.partyId !== partyId) continue;
      if (partyName && !spr.partyId && spr.partyName && spr.partyName !== partyName) continue;
      if (spr.worksiteType && spr.worksiteType !== worksiteType) continue;
      for (const b of spr.bundles || []) {
        const bLot = String(b.lotNo || spr.lotNo || "").trim();
        if (!lotSet.has(bLot)) continue;
        const bNo = String(b.bundleNo || "").trim();
        const bQty = Number(b.returnQty || b.qty || 0);
        const sourceReturnNo = String(spr.sprNo || "").trim();
        const alreadyIssued = issuedQtyMap.get(`${bLot}::${bNo}::${sourceReturnNo}`) || 0;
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
    setAppliedSizes(issueMode === "Scan" || Boolean(editId)
      ? Array.from(new Set(nextBundles.map((bundle) => String(bundle.size || "-").trim() || "-")))
      : []);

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
  }, [cuttingOrders, preFinishingReturns, issuedQtyMap, partyId, partyName, worksiteType, issueMode, editId]);

  const handleToggleDrawerLot = (lotNoVal: string) => {
    setSelectedLotNos((prev) => {
      const next = prev.includes(lotNoVal) ? prev.filter((x) => x !== lotNoVal) : [...prev, lotNoVal];
      syncLotData(next);
      return next;
    });
  };

  const handleDrawerLotSelect = (lotNoVal: string) => {
    const isCurrentlySelected = selectedLotNos.includes(lotNoVal);
    handleToggleDrawerLot(lotNoVal);
    if (!isCurrentlySelected) {
      setProcessDraft(processName);
      setProcessModalOpen(true);
    }
  };

  const handlePartySelect = (id: string) => {
    setSelectedLotNos([]);
    setBundles([]);
    setAppliedSizes([]);
    setMaterials([]);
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

  const handleWorksiteTypeChange = (value: string) => {
    if (value !== worksiteType) {
      setSelectedLotNos([]);
      setBundles([]);
      setAppliedSizes([]);
      setMaterials([]);
    }
    setWorksiteType(value);
  };

  const selectedPrimaryLot = useMemo(() => {
    if (selectedLotNos.length === 0) return null;
    return drawerLotRows.find((l) => l.lotNo === selectedLotNos[0]) || null;
  }, [drawerLotRows, selectedLotNos]);

  const sizeRows = useMemo(() => {
    const grouped = new Map<string, PfiBundleRow[]>();
    for (const bundle of bundles) {
      const size = String(bundle.size || "-").trim() || "-";
      grouped.set(size, [...(grouped.get(size) || []), bundle]);
    }
    return Array.from(grouped, ([size, rows]) => ({
      size,
      rows,
      selected: rows.every((row) => row.selected !== false),
      pendingQty: rows.reduce((sum, row) => sum + (Number(row.availableQty) || 0), 0),
    }));
  }, [bundles]);
  const checkedSizes = useMemo(() => sizeRows.filter((row) => row.selected).map((row) => row.size), [sizeRows]);
  const sizeSelectionApplied = checkedSizes.length === appliedSizes.length && checkedSizes.every((size) => appliedSizes.includes(size));
  const activeBundles = useMemo(
    () => bundles.filter((bundle) => appliedSizes.includes(String(bundle.size || "-").trim() || "-")),
    [bundles, appliedSizes]
  );
  const totalQty = useMemo(() => activeBundles.reduce((acc, b) => acc + (Number(b.qty) || 0), 0), [activeBundles]);
  const allSelected = bundles.length > 0 && bundles.every((b) => b.selected !== false);
  const visibleBundles = useMemo(
    () => bundles.map((bundle, index) => ({ bundle, index })).filter(({ bundle }) => appliedSizes.includes(String(bundle.size || "-").trim() || "-")),
    [bundles, appliedSizes]
  );

  const handleSave = async () => {
    if (!processName.trim()) {
      toast.error("Please select a process");
      return;
    }
    if (!partyName.trim() && !partyId) {
      toast.error("Please select a Master / Party");
      setPartyDrawerOpen(true);
      return;
    }
    if (!sizeSelectionApplied) {
      toast.error("Click OK to apply your selected sizes");
      return;
    }
    if (!activeBundles.length || totalQty <= 0) {
      toast.error("Please select at least one available bundle");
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
      fpiNo: fpiNo.trim(),
      issueDate: issueDate || todayIso(),
      expDate: expDate || null,
      worksiteType,
      processName: processName.trim() || "",
      issueMode,
      sourceType: issueMode === "Scan" ? "By Scan" : "By Manual",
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
        await finishingBundleIssueService.update(editId, payload);
        toast.success("Finishing Bundle Issue updated");
      } else {
        await finishingBundleIssueService.create(payload);
        toast.success("Finishing Bundle Issue saved");
      }
      router.push("/dashboard/production/in-house/finishing/issue/bundle-wise");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save Finishing Bundle Issue");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editId) return;
    setSaving(true);
    try {
      await finishingBundleIssueService.remove(editId);
      toast.success("Deleted Finishing Bundle Issue");
      setConfirmDeleteOpen(false);
      router.push("/dashboard/production/in-house/finishing/issue/bundle-wise");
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

  return (
    <DashboardLayout title="Bundle Issue [ Finishing ]">
      {processModalOpen && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
          onClick={() => setProcessModalOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="finishing-process-dialog-title"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-xl overflow-visible rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#171A22] shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#E7E0D2] dark:border-white/[0.08] px-5 py-4">
              <h2 id="finishing-process-dialog-title" className="text-lg font-extrabold text-[#0A0E1A] dark:text-white">Select Process</h2>
              <button type="button" onClick={() => setProcessModalOpen(false)} aria-label="Close process selection" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06] dark:text-slate-300">
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="space-y-2 px-5 py-5">
              <label htmlFor="finishing-process-select" className="block text-xs font-bold text-slate-700 dark:text-slate-300">Select Process</label>
              <ThemeSelectDropdown
                value={processDraft}
                onChange={setProcessDraft}
                options={processDropdownOptions}
                placeholder="Select..."
                usePortal
                className="w-full"
                buttonClassName="w-full justify-between h-11 rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                menuClassName="min-w-[260px]"
              />
            </div>
            <footer className="flex justify-end gap-2 px-5 pb-5">
              <button type="button" onClick={() => setProcessModalOpen(false)} className="h-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-slate-100 dark:bg-[#292b31] px-4 text-xs font-bold text-slate-700 dark:text-white hover:bg-slate-200 dark:hover:bg-[#34363d]">Cancel</button>
              <button type="button" onClick={() => { setProcessName(processDraft); setProcessModalOpen(false); }} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#E8C16D] px-4 text-xs font-bold text-[#0A0E1A] hover:bg-[#f0cd83]">
                <Check className="h-3.5 w-3.5" /> OK
              </button>
            </footer>
          </section>
        </div>,
        document.body
      )}
      <div className="space-y-4 font-sans min-w-0 w-full">
        {/* "" Top Header Bar "" */}
        <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <h1 className="text-base min-[425px]:text-xl md:text-[22px] lg:text-[24px] font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                Bundle Issue [ Finishing ]
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:ml-auto">
              {editId && (
                <button
                  type="button"
                  onClick={() => router.push("/dashboard/production/in-house/finishing/issue/bundle-wise")}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-bold text-[#0A0E1A] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer shrink-0 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Back to List</span>
                </button>
              )}
              {!editId && <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/finishing/issue/bundle-wise")}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-bold text-[#0A0E1A] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer shrink-0 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Back to List</span>
              </button>}
              {editId && (
                <div className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-100 dark:bg-[#252932] px-3.5 text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {issueMode === "Scan" ? "Repairing By" : "Create By Manual"}
                  {issueMode === "Scan" && <ScanLine className="h-4 w-4" />}
                </div>
              )}
              <div className="h-9 px-3.5 rounded-xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-xs flex items-center whitespace-nowrap select-all">
                {fpiNo || "FPI/2026-2027/1"}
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
            {/* Process selector */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 whitespace-nowrap">Process</span>
              {editId ? (
                <div className="flex h-9 min-w-36 items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-slate-100 dark:bg-[#252932] px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {displayOrFallback(processName, "-")}
                </div>
              ) : (
                <ThemeSelectDropdown
                  value={processName}
                  onChange={setProcessName}
                  options={processDropdownOptions}
                  placeholder="Select..."
                  className="w-36 sm:w-44"
                  buttonClassName="w-full justify-between h-9 px-3.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              )}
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
                ...(editId ? [{ label: "Lot No.", value: displayOrFallback(selectedLotNos[0] || visibleBundles[0]?.bundle.lotNo) }] : []),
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
            <div className={`grid grid-cols-1 ${!editId && issueMode === "Manual" ? "xl:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.75fr)]" : ""} gap-4 items-stretch`}>

            {/* Size selection */}
            {!editId && issueMode === "Manual" && <section className="min-w-0 h-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-[#0A0E1A] dark:text-white">Size Detail.</h2>

              <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full text-left border-collapse min-w-[420px]">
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
                      <th className="py-2.5 px-3">Size.</th>
                      <th className="py-2.5 px-3 text-right">Pending Qty.</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {loading ? (
                      <tr><td colSpan={4} className="py-12 text-center text-slate-400">Loading sizes...</td></tr>
                    ) : sizeRows.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-14 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                              <ClipboardList className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-semibold">No batch found</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      sizeRows.map((row, idx) => (
                        <tr key={`${row.size}-${idx}`} className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]">
                          <td className="py-2 px-3 text-center text-slate-500 font-mono">{idx + 1}</td>
                          <td className="py-2 px-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={(e) => setBundles((prev) => prev.map((b) => (String(b.size || "-").trim() || "-") === row.size ? { ...b, selected: e.target.checked } : b))}
                              className="rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-3 font-semibold text-[#0A0E1A] dark:text-white">{row.size}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700 dark:text-slate-300">{row.pendingQty.toFixed(2)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>

                  <tfoot>
                    <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-sm font-bold text-[#0A0E1A] dark:text-white">
                      <td colSpan={3} className="py-2 px-3 text-right text-slate-500">Total:</td>
                      <td className="py-2 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">{sizeRows.reduce((sum, row) => sum + row.pendingQty, 0).toFixed(2)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setAppliedSizes(checkedSizes)}
                  disabled={sizeRows.length === 0 || checkedSizes.length === 0 || sizeSelectionApplied}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-100 dark:bg-[#252932] px-3 text-xs font-bold text-slate-600 dark:text-slate-300 transition-colors hover:bg-[#FFF3D6] dark:hover:bg-[#332a18] hover:border-[#E8C16D]/50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  OK
                </button>
              </div>
            </section>}

            {/* Bundle issue detail */}
            <section className={`min-w-0 ${editId ? "" : "h-full"} flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm space-y-3`}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-[#0A0E1A] dark:text-white">Bundle Detail.</h2>
                {editId && (
                  <button
                    type="button"
                    disabled={visibleBundles.length === 0}
                    onClick={() => window.print()}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#171A22] px-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#E8C16D] disabled:opacity-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Size Wise Print</span>
                  </button>
                )}
              </div>

              <div className={`w-full ${editId ? "max-h-[min(48vh,420px)] overflow-auto" : "flex-1 min-h-0 flex flex-col overflow-x-auto"} custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]`}>
                <table className="w-full h-full text-left border-collapse min-w-[900px]">
                  <thead>
                    <tr className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-center w-12">No.</th>
                      <th className="py-2.5 px-3">Bundle No.</th>
                      <th className="py-2.5 px-3 text-right">Bundle Qty.</th>
                      <th className="py-2.5 px-3 text-right">Past Qty.</th>
                      <th className="py-2.5 px-3 text-right">Req. Qty.</th>
                      <th className="py-2.5 px-3 text-right">Issue Qty.</th>
                      <th className="py-2.5 px-3">Remark.</th>
                      {editId && <th className="w-12 py-2.5 px-2 text-center"><Printer className="mx-auto h-3.5 w-3.5" /></th>}
                    </tr>
                  </thead>

                  <tbody className="h-full divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {loading ? (
                      <tr><td colSpan={editId ? 8 : 7} className="py-12 text-center text-slate-400">Loading bundles...</td></tr>
                    ) : visibleBundles.length === 0 ? (
                      <tr className="h-full">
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
                      visibleBundles.map(({ bundle: row, index: bundleIndex }, idx) => (
                        <tr key={`${row.lotNo}-${row.bundleNo}-${idx}`} className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]">
                          <td className="py-2 px-3 text-center text-slate-500 font-mono">{idx + 1}</td>
                          <td className="py-2 px-3 font-mono font-semibold text-[#0A0E1A] dark:text-white">
                            <div>{row.bundleNo || "-"}</div>
                            <div className="text-[10px] text-slate-400">{row.lotNo} {row.size ? `* ${row.size}` : ""}</div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700 dark:text-slate-300">{Number(row.bundleQty ?? row.qty ?? 0).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-500 dark:text-slate-400">{Number(row.pendingQty || 0).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-500 dark:text-slate-400">{Number(row.availableQty ?? row.qty ?? 0).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={row.qty}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setBundles((prev) => prev.map((b, i) => i === bundleIndex ? { ...b, qty: val } : b));
                                }}
                                className="h-7 w-24 px-2 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                              {editId && <span className="text-[10px] text-slate-400">PCS</span>}
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.remarks || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBundles((prev) => prev.map((b, i) => i === bundleIndex ? { ...b, remarks: val } : b));
                              }}
                              placeholder="Remark..."
                              className="h-7 w-full min-w-[110px] px-2 text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                            />
                          </td>
                          {editId && (
                            <td className="py-2 px-2 text-center">
                              <button type="button" title={`Print ${row.bundleNo || "bundle"}`} onClick={() => window.print()} className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#171A22] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D]">
                                <Printer className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>

                  <tfoot>
                    <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-sm font-bold text-[#0A0E1A] dark:text-white">
                      <td colSpan={5} className="py-2 px-3 text-right text-slate-500">Total:</td>
                      <td className="py-2 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                        {totalQty.toFixed(2)}
                      </td>
                      <td />
                      {editId && <td />}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
            </div>

            {/* Card 2: Required Material Estimate */}
            <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm space-y-3">
              <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">Required Material Estimate.</h2>

              <div className={`w-full ${editId ? "max-h-[min(36vh,320px)] overflow-auto" : "overflow-x-auto"} custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]`}>
                <table className="w-full text-left border-collapse min-w-[1000px]">
                  <thead>
                    <tr className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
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
                  onChange={handleWorksiteTypeChange}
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
                                  onClick={() => handleDrawerLotSelect(l.lotNo)}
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
        title="Delete Finishing Bundle Issue"
        itemLabel={fpiNo}
        loading={saving}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </DashboardLayout>
  );
}
