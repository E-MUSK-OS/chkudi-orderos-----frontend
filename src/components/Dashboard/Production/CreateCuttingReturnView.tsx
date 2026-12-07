"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calculator,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  ClipboardList,
  Download,
  ListChecks,
  Paperclip,
  PlusCircle,
  Printer,
  Save,
  Scissors,
  Search,
  Send,
  Share2,
  Shirt,
  SlidersHorizontal,
  Trash2,
  User,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import {
  CuttingLotOption,
  CuttingPartyOption,
} from "./services/cuttingOrder.service";
import { CuttingLayerReturnRecord } from "./services/cuttingLayerReturn.service";
import {
  CprBundleRow,
  CprJobWorkDispatch,
  CprLotEntry,
  CprSizeBundleEntry,
  CprSizeDetailRow,
  cuttingReturnService,
} from "./services/cuttingReturn.service";

function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fmtDateTime(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  let hours = d.getHours();
  const ampm = hours >= 12 ? "pm" : "am";
  hours = hours % 12 || 12;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}, ${pad(hours)}:${pad(d.getMinutes())} ${ampm}`;
}

const WORKSITE_OPTIONS: ThemeSelectOption[] = [
  { value: "In House", label: "In House" },
  { value: "Out Side", label: "Out Side" },
];

const CUTTING_ORDER_STATUS_OPTIONS: ThemeSelectOption[] = [
  { value: "Open", label: "Open" },
  { value: "Paused", label: "Paused" },
  { value: "Closed", label: "Closed" },
  { value: "Completed", label: "Completed" },
];

const JOB_WORK_PROCESS_OPTIONS: ThemeSelectOption[] = [
  { value: "Stitching", label: "Stitching" },
  { value: "Washing", label: "Washing" },
  { value: "Finishing", label: "Finishing" },
  { value: "Embroidery", label: "Embroidery" },
  { value: "Printing", label: "Printing" },
];

export default function CreateCuttingReturnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const recordId = searchParams.get("id");
  const isEditing = Boolean(recordId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [cprNo, setCprNo] = useState("CPR/2026-2027/1");
  const [returnDate, setReturnDate] = useState(todayIso);
  const [worksiteType, setWorksiteType] = useState("In House");
  const [bundleMode, setBundleMode] = useState<"Manual" | "Auto">("Manual");
  const [partyId, setPartyId] = useState("");
  const [existingPartyName, setExistingPartyName] = useState("");
  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("OrderOS User");
  const [checkedBy, setCheckedBy] = useState("");
  const [cuttingOrderStatus, setCuttingOrderStatus] = useState("Open");
  const [jobWorkDispatches, setJobWorkDispatches] = useState<
    CprJobWorkDispatch[]
  >([]);

  const [jobWorkModalOpen, setJobWorkModalOpen] = useState(false);
  const [jobWorkPartyId, setJobWorkPartyId] = useState("");
  const [jobWorkWorksite, setJobWorkWorksite] = useState("Out Side");
  const [jobWorkProcess, setJobWorkProcess] = useState("Stitching");
  const [jobWorkDate, setJobWorkDate] = useState(todayIso);
  const [jobWorkRemarks, setJobWorkRemarks] = useState("");
  const [sendingJobWork, setSendingJobWork] = useState(false);

  const [selectedLots, setSelectedLots] = useState<CprLotEntry[]>([]);
  const [bundles, setBundles] = useState<CprBundleRow[]>([]);
  const [sizeDetails, setSizeDetails] = useState<CprSizeDetailRow[]>([]);
  const [matchedCplrNo, setMatchedCplrNo] = useState("");

  // Modals & Drawers
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [partyDropdownOpen, setPartyDropdownOpen] = useState(false);
  const [partySearch, setPartySearch] = useState("");
  const [drawerLotSearch, setDrawerLotSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const partyDropdownRef = useRef<HTMLDivElement>(null);

  const [bundleModeModalOpen, setBundleModeModalOpen] = useState(false);
  const [pendingLotNo, setPendingLotNo] = useState<string | null>(null);
  const [bundleModalIdx, setBundleModalIdx] = useState<number | null>(null);
  const [bundleDraft, setBundleDraft] = useState<CprSizeBundleEntry[]>([]);
  const [printLabelData, setPrintLabelData] = useState<{
    size: string;
    bundleNo?: string;
    qty: number;
  } | null>(null);
  const [configModalRow, setConfigModalRow] = useState<CprBundleRow | null>(
    null
  );

  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [layerReturns, setLayerReturns] = useState<CuttingLayerReturnRecord[]>(
    []
  );

  const loadMeta = useCallback(async () => {
    try {
      setLoading(true);
      const data = await cuttingReturnService.getAll();
      setParties(data.parties || []);
      setLots(data.lots || []);
      setLayerReturns(data.layerReturns || []);

      if (recordId) {
        const existing = (data.records || []).find((r) => r.id === recordId);
        if (existing) {
          setCprNo(existing.cprNo);
          setReturnDate(
            existing.returnDate
              ? new Date(existing.returnDate).toISOString().split("T")[0]
              : todayIso()
          );
          setWorksiteType(existing.worksiteType || "In House");
          setBundleMode(existing.bundleMode === "Auto" ? "Auto" : "Manual");
          setPartyId(existing.partyId || "");
          setExistingPartyName(existing.partyName || "");
          const existingLots =
            Array.isArray(existing.lots) && existing.lots.length > 0
              ? existing.lots
              : existing.lotNo
                ? [
                    {
                      lotNo: existing.lotNo,
                      productSku: existing.productSku || "",
                    },
                  ]
                : [];
          setSelectedLots(existingLots);
          setBundles(Array.isArray(existing.bundles) ? existing.bundles : []);
          setSizeDetails(
            Array.isArray(existing.sizeDetails) ? existing.sizeDetails : []
          );
          setRemarks(existing.remarks || "");
          setPreparedBy(
            existing.preparedBy || data.preparedBy || "OrderOS User"
          );
          setCheckedBy(existing.checkedBy || "");
          const firstLotNo = existingLots[0]?.lotNo || existing.lotNo || "";
          const matchedCo = (data.cuttingOrders || []).find(
            (co) => co.lotNo === firstLotNo
          );
          setCuttingOrderStatus(
            existing.cuttingOrderStatus || matchedCo?.status || "Open"
          );
          setJobWorkDispatches(
            Array.isArray(existing.jobWorkDispatches)
              ? existing.jobWorkDispatches
              : []
          );
        } else {
          toast.error("Cutting Return record not found.");
        }
      } else {
        setCprNo(data.nextCprNo || "CPR/2026-2027/1");
        setPreparedBy(data.preparedBy || "OrderOS User");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Cutting Return options");
    } finally {
      setLoading(false);
    }
  }, [recordId]);

  useEffect(() => {
    loadMeta();
    if (!recordId) {
      const timer = setTimeout(() => setPartyDrawerOpen(true), 150);
      return () => clearTimeout(timer);
    }
  }, [loadMeta, recordId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        partyDropdownRef.current &&
        !partyDropdownRef.current.contains(e.target as Node)
      ) {
        setPartyDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredParties = useMemo(() => {
    const q = partySearch.trim().toLowerCase();
    if (!q) return parties;
    return parties.filter(
      (p) =>
        p.partyName.toLowerCase().includes(q) ||
        (p.mobile || "").toLowerCase().includes(q) ||
        (p.address || "").toLowerCase().includes(q)
    );
  }, [parties, partySearch]);

  const selectedParty = useMemo(
    () => parties.find((p) => p.id === partyId) || null,
    [parties, partyId]
  );

  const activeLotEntry = selectedLots[0] || null;
  const activeLotMeta = useMemo(
    () =>
      activeLotEntry
        ? lots.find((l) => l.lotNo === activeLotEntry.lotNo) || null
        : null,
    [lots, activeLotEntry]
  );

  const filteredDrawerLots = useMemo(() => {
    const q = drawerLotSearch.trim().toLowerCase();
    if (!q) return lots;
    return lots.filter(
      (l) =>
        l.lotNo.toLowerCase().includes(q) ||
        (l.productSku || "").toLowerCase().includes(q) ||
        (l.partyName || "").toLowerCase().includes(q)
    );
  }, [lots, drawerLotSearch]);

  const checkedByOptions: ThemeSelectOption[] = useMemo(() => {
    const names = new Set<string>();
    if (preparedBy) names.add(preparedBy);
    for (const p of parties) {
      if (p.partyName) names.add(p.partyName);
    }
    return Array.from(names).map((n) => ({ value: n, label: n }));
  }, [parties, preparedBy]);

  const applyLotAndMode = (chosenLotNo: string, mode: "Manual" | "Auto") => {
    setBundleMode(mode);
    const foundLot = lots.find((l) => l.lotNo === chosenLotNo);
    if (!foundLot) return;

    setSelectedLots([
      { lotNo: foundLot.lotNo, productSku: foundLot.productSku || "" },
    ]);

    // Load batches from matching CuttingLayerReturn records in PostgreSQL
    const loadedBatches: CprBundleRow[] = [];
    let foundCplr = "";
    for (const cplr of layerReturns) {
      const cplrLots = Array.isArray(cplr.lots) ? cplr.lots : [];
      const matchesLot =
        cplr.lotNo === chosenLotNo ||
        cplrLots.some((x) => x.lotNo === chosenLotNo);
      if (!matchesLot) continue;
      if (!foundCplr) foundCplr = cplr.cplrNo;

      for (const d of cplr.layerDetails || []) {
        const layers = Number(d.layerCount ?? d.layers ?? 0);
        const pcsPerLayer = Number(d.pcsPerLayer ?? 1);
        const totalPcs = Number(d.totalPcs ?? d.pcs ?? layers * pcsPerLayer);
        loadedBatches.push({
          selected: true,
          batchNo: d.batchNo || cplr.cplrNo,
          date: d.receivedDate || cplr.entryDate,
          noOfTaka: 1,
          noOfLayer: layers,
          layerPerPcs: pcsPerLayer,
          layerConfig: d.materialName || "-",
          sizeConfig: d.sizeConfig,
          cutQty: totalPcs,
          bundleNo: d.batchNo || cplr.cplrNo,
          lotNo: d.lotNo || cplr.lotNo,
          productSku: d.productSku || cplr.productSku,
          size: d.size || "",
          returnQty: totalPcs,
          shortQty: Number(d.shortQty || 0),
          remarks: d.remarks || "",
        });
      }
    }
    setMatchedCplrNo(foundCplr);
    setBundles(loadedBatches);

    // Populate Bundle details. from Lot sizes
    const lotCutQty = loadedBatches.reduce(
      (s, b) => s + (Number(b.cutQty) || 0),
      0
    );
    const activeSizes = (foundLot.sizes || []).filter(
      (s) => Number(s.qty) > 0
    );
    const builtSizes: CprSizeDetailRow[] = (
      activeSizes.length > 0 ? activeSizes : foundLot.sizes || []
    ).map((s) => {
      const ordQty = Number(s.qty || 0);
      const autoRec = mode === "Auto" ? ordQty : 0;
      const autoBundle = mode === "Auto" && ordQty > 0 ? 1 : 0;
      return {
        size: String(s.size || ""),
        orderQty: ordQty,
        pendingQty: Math.max(0, ordQty - autoRec),
        bundleCount: autoBundle,
        receivedQty: autoRec,
        shortQty: 0,
        rate: 0,
        amount: 0,
      };
    });
    if (builtSizes.length === 0 && (foundLot.totalQty || lotCutQty) > 0) {
      const qty = Number(foundLot.totalQty || lotCutQty);
      const autoRec = mode === "Auto" ? qty : 0;
      builtSizes.push({
        size: "ALL",
        orderQty: qty,
        pendingQty: Math.max(0, qty - autoRec),
        bundleCount: mode === "Auto" ? 1 : 0,
        receivedQty: autoRec,
        shortQty: 0,
        rate: 0,
        amount: 0,
      });
    }
    setSizeDetails(builtSizes);
  };

  const handleSelectLotFromDrawer = (chosenLotNo: string) => {
    setPendingLotNo(chosenLotNo);
    setPartyDrawerOpen(false);
    setBundleModeModalOpen(true);
  };

  const handleConfirmBundleMode = (mode: "Manual" | "Auto") => {
    setBundleModeModalOpen(false);
    const targetLot = pendingLotNo || activeLotEntry?.lotNo;
    if (targetLot) {
      applyLotAndMode(targetLot, mode);
    } else {
      setBundleMode(mode);
    }
    setPendingLotNo(null);
  };

  const updateSizeRow = (idx: number, patch: Partial<CprSizeDetailRow>) => {
    setSizeDetails((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        next.pendingQty = Math.max(
          0,
          Number(next.orderQty || 0) -
            Number(next.receivedQty || 0) -
            Number(next.shortQty || 0)
        );
        next.amount = Number(
          (Number(next.receivedQty || 0) * Number(next.rate || 0)).toFixed(2)
        );
        return next;
      })
    );
  };

  const removeSizeRow = (idx: number) => {
    setSizeDetails((prev) => prev.filter((_, i) => i !== idx));
  };

  const allBatchesSelected =
    bundles.length > 0 && bundles.every((b) => b.selected !== false);

  const totalCuttingQty = useMemo(
    () => bundles.reduce((s, b) => s + (Number(b.cutQty) || 0), 0),
    [bundles]
  );

  const sizeSums = useMemo(() => {
    return sizeDetails.reduce(
      (acc, r) => ({
        orderQty: acc.orderQty + (Number(r.orderQty) || 0),
        pendingQty: acc.pendingQty + (Number(r.pendingQty) || 0),
        bundleCount: acc.bundleCount + (Number(r.bundleCount) || 0),
        receivedQty: acc.receivedQty + (Number(r.receivedQty) || 0),
        shortQty: acc.shortQty + (Number(r.shortQty) || 0),
        amount: acc.amount + (Number(r.amount) || 0),
      }),
      {
        orderQty: 0,
        pendingQty: 0,
        bundleCount: 0,
        receivedQty: 0,
        shortQty: 0,
        amount: 0,
      }
    );
  }, [sizeDetails]);

  const handleSave = async () => {
    const activeBundles = bundles.filter((b) => b.selected !== false);
    if (
      selectedLots.length === 0 &&
      activeBundles.length === 0 &&
      sizeDetails.length === 0
    ) {
      toast.error("Please select a Party & Lot first.");
      return;
    }

    try {
      setSaving(true);
      const payload = {
        cprNo,
        returnDate: returnDate
          ? new Date(`${returnDate}T00:00:00`).toISOString()
          : new Date().toISOString(),
        worksiteType,
        bundleMode,
        lotNo: selectedLots.map((l) => l.lotNo).join(", "),
        productSku: selectedLots.map((l) => l.productSku).join(", "),
        partyId: selectedParty?.id || partyId || null,
        partyName: selectedParty?.partyName || existingPartyName || null,
        partyMobile: selectedParty?.mobile || null,
        partyAddress: selectedParty?.address || null,
        partyGstin: selectedParty?.gstin || null,
        lots: selectedLots,
        bundles: activeBundles,
        sizeDetails,
        bundleCount: sizeSums.bundleCount || activeBundles.length,
        returnQty: sizeSums.receivedQty,
        shortQty: sizeSums.shortQty,
        totalAmount: sizeSums.amount,
        remarks,
        preparedBy,
        checkedBy,
        cuttingOrderStatus,
        jobWorkDispatches,
      };

      if (isEditing && recordId) {
        await cuttingReturnService.update(recordId, payload);
        toast.success(`Cutting Return ${cprNo} updated.`);
      } else {
        await cuttingReturnService.create(payload);
        toast.success(`Cutting Return ${cprNo} created.`);
      }
      router.push("/dashboard/production/in-house/cutting/return");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Cutting Return");
    } finally {
      setSaving(false);
    }
  };

  const handleSendJobWork = async () => {
    if (!recordId) return;
    const selectedJwParty = parties.find((p) => p.id === jobWorkPartyId);
    const partyLabel =
      selectedJwParty?.partyName || existingPartyName || "In House";
    const totalBundlesCount =
      sizeSums.bundleCount || bundles.filter((b) => b.selected !== false).length;
    const totalQty = sizeSums.receivedQty || 0;

    if (totalQty <= 0 && totalBundlesCount <= 0) {
      toast.error("No bundle quantity available to send to Job Work.");
      return;
    }

    const newDispatch: CprJobWorkDispatch = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}`,
      partyId: selectedJwParty?.id || partyId || null,
      partyName: partyLabel,
      worksiteType: jobWorkWorksite,
      processName: jobWorkProcess,
      dispatchDate: jobWorkDate || todayIso(),
      bundleCount: totalBundlesCount,
      qty: totalQty,
      remarks: jobWorkRemarks.trim(),
      createdAt: new Date().toISOString(),
    };

    const nextDispatches = [newDispatch, ...jobWorkDispatches];
    try {
      setSendingJobWork(true);
      await cuttingReturnService.update(recordId, {
        jobWorkDispatches: nextDispatches,
      });
      setJobWorkDispatches(nextDispatches);
      setJobWorkModalOpen(false);
      toast.success(
        `Sent ${totalQty} PCS (${totalBundlesCount} bundles) to ${jobWorkProcess} Job Work (${partyLabel}).`
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to send to Job Work");
    } finally {
      setSendingJobWork(false);
    }
  };

  const handleDelete = async () => {
    if (!isEditing || !recordId) return;
    if (!window.confirm(`Delete ${cprNo}?`)) return;
    try {
      setDeleting(true);
      await cuttingReturnService.remove(recordId);
      toast.success(`${cprNo} deleted.`);
      router.push("/dashboard/production/in-house/cutting/return");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Cutting Return");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title={isEditing ? `Edit Return (${cprNo})` : "Return [ Cutting ]"}
    >
      <div className="space-y-4 font-sans min-w-0 w-full">
        {/* 1. Top Header Bar */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <Scissors className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                  Return [ Cutting ]
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  In House • Cutting Return
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto sm:ml-auto">
              <button
                type="button"
                onClick={() =>
                  router.push("/dashboard/production/in-house/cutting/return")
                }
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer min-h-[40px] w-full sm:w-auto whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span>Back to List</span>
              </button>

              <div className="h-10 px-2 sm:px-3.5 rounded-xl sm:rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-[10.5px] sm:text-sm flex items-center justify-center whitespace-nowrap select-all w-full sm:w-auto">
                {cprNo}
              </div>

              <div className="col-span-2 sm:col-span-1 w-full sm:w-36">
                <DatePicker
                  allowInput
                  value={returnDate}
                  onChange={(_, str) => setReturnDate(str || todayIso())}
                  placeholder="YYYY-MM-DD"
                  dateFormat="yyyy-MM-dd"
                  className="w-full"
                  buttonClassName="h-9 sm:h-10 px-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Meta Bar: BUNDLE | Manual + Lot/Party Summary Chip */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setBundleModeModalOpen(true)}
              className="inline-flex items-center gap-2 sm:gap-2.5 h-9 px-3 sm:px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[11px] sm:text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
              title="Change Bundle Generation Mode"
            >
              <span className="w-2 h-2 rounded-full bg-slate-400" />
              <span className="text-[10px] tracking-wider uppercase text-slate-500 dark:text-slate-400 font-semibold">
                BUNDLE
              </span>
              <span className="h-3.5 w-px bg-[#E7E0D2] dark:bg-white/[0.12]" />
              <span>{bundleMode}</span>
            </button>

            <div className="contents xl:flex xl:flex-nowrap xl:items-center xl:gap-2.5 2xl:gap-3 xl:ml-auto">
              {isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setJobWorkPartyId(partyId || "");
                    setJobWorkWorksite(worksiteType || "Out Side");
                    setJobWorkDate(todayIso());
                    setJobWorkRemarks("");
                    setJobWorkModalOpen(true);
                  }}
                  className="ml-auto xl:ml-0 inline-flex items-center gap-1.5 sm:gap-2 h-9 px-3 sm:px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[11px] sm:text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition-all whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5 text-slate-400" />
                  <span>Send to Job Work</span>
                  {jobWorkDispatches.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                      {jobWorkDispatches.length}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setPartyDrawerOpen(true)}
                className="w-full xl:w-auto grid grid-cols-2 sm:inline-flex sm:flex-wrap xl:flex-nowrap items-center gap-x-4 gap-y-2.5 sm:gap-3 xl:gap-2 2xl:gap-3 px-3.5 py-2.5 sm:px-3 sm:py-1.5 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition-all cursor-pointer shadow-xs text-left"
              >
                <div className="col-span-2 sm:col-span-1 flex items-center gap-2.5 sm:gap-3">
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] shrink-0">
                    <Shirt className="w-4 h-4" />
                  </div>
                  {activeLotEntry && (
                    <div className="text-left leading-tight">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">
                        LOT NO.
                      </div>
                      <div className="text-[11px] font-bold font-mono text-[#0A0E1A] dark:text-white">
                        {activeLotEntry.lotNo}
                      </div>
                    </div>
                  )}
                </div>
                {activeLotEntry && (
                  <div className="hidden sm:block h-6 w-px bg-[#E8C16D]/30" />
                )}
                <div className="col-span-2 sm:col-span-1 text-left leading-tight">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    SKU
                  </div>
                  <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white break-words sm:truncate sm:max-w-[140px] xl:max-w-[110px] 2xl:max-w-[140px]">
                    {activeLotEntry?.productSku ||
                      activeLotMeta?.productSku ||
                      "—"}
                  </div>
                </div>
                <div className="hidden sm:block h-6 w-px bg-[#E8C16D]/30" />
                <div className="text-left leading-tight">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Category
                  </div>
                  <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white sm:truncate sm:max-w-[100px]">
                    {activeLotMeta?.category || "—"}
                  </div>
                </div>
                <div className="hidden sm:block h-6 w-px bg-[#E8C16D]/30" />
                <div className="text-left leading-tight">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Ref. Party
                  </div>
                  <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white sm:truncate sm:max-w-[120px] xl:max-w-[95px] 2xl:max-w-[120px]">
                    {activeLotMeta?.partyName || "—"}
                  </div>
                </div>
                <div className="hidden sm:block h-6 w-px bg-[#E8C16D]/30" />
                <div className="text-left leading-tight">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Brand
                  </div>
                  <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white">
                    —
                  </div>
                </div>
                <div className="hidden sm:block h-6 w-px bg-[#E8C16D]/30" />
                <div className="text-left leading-tight">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Worksite
                  </div>
                  <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white">
                    {worksiteType}
                  </div>
                </div>
                <div className="hidden sm:block h-6 w-px bg-[#E8C16D]/30" />
                <div className="col-span-2 sm:col-span-1 text-left leading-tight">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Party
                  </div>
                  <div className="text-[11px] font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-2 sm:truncate sm:max-w-[140px] xl:max-w-[110px] 2xl:max-w-[140px]">
                    {selectedParty?.partyName || existingPartyName || "Select Party"}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* 3. Main Content Area (Scoped for Slide-over Party Details Drawer) */}
        <div
          className={`relative min-w-0 w-full overflow-x-clip ${
            partyDrawerOpen ? "min-h-[calc(100vh-235px)] sm:min-h-[580px]" : ""
          }`}
        >
          <div className="space-y-4">
            {/* Batch Details. */}
            <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                  Batch Details.
                </h2>

                {(matchedCplrNo || totalCuttingQty > 0) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {matchedCplrNo && (
                      <span className="inline-flex items-center h-7 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[11px] font-mono font-bold text-[#0A0E1A] dark:text-white">
                        {matchedCplrNo}
                      </span>
                    )}
                    <span className="inline-flex items-center h-7 px-3 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[11px] font-bold text-[#B88728] dark:text-[#E8C16D]">
                      Total Cutting Qty - {totalCuttingQty} Pcs.
                    </span>
                  </div>
                )}
              </div>

              <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full text-left border-collapse table-auto">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-center w-12">No.</th>
                      <th className="py-2.5 px-2.5 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={allBatchesSelected}
                          onChange={(e) =>
                            setBundles((prev) =>
                              prev.map((b) => ({
                                ...b,
                                selected: e.target.checked,
                              }))
                            )
                          }
                          className="h-3.5 w-3.5 rounded accent-[#E8C16D] cursor-pointer"
                        />
                      </th>
                      <th className="py-2.5 px-3">Batch No.</th>
                      <th className="py-2.5 px-3">Date.</th>
                      <th className="py-2.5 px-3 text-right">No. of Taka.</th>
                      <th className="py-2.5 px-3 text-right">No. of Layer.</th>
                      <th className="py-2.5 px-3 text-right">Layer / Pcs.</th>
                      <th className="py-2.5 px-3 text-center">
                        Layer Configuration.
                      </th>
                      <th className="py-2.5 px-3 text-right">Cut Qty.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {loading ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="py-10 text-center text-slate-400"
                        >
                          Loading...
                        </td>
                      </tr>
                    ) : bundles.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-10 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                              <ClipboardList className="w-5 h-5" />
                            </div>
                            <p className="text-xs font-medium">No batch found</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      bundles.map((row, idx) => (
                        <tr
                          key={idx}
                          className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                        >
                          <td className="py-2.5 px-3 text-center font-mono text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={row.selected !== false}
                              onChange={(e) =>
                                setBundles((prev) =>
                                  prev.map((b, i) =>
                                    i === idx
                                      ? { ...b, selected: e.target.checked }
                                      : b
                                  )
                                )
                              }
                              className="h-3.5 w-3.5 rounded accent-[#E8C16D] cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {row.batchNo || row.bundleNo || "-"}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {fmtDateTime(row.date || returnDate)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                            {Number(row.noOfTaka ?? 1)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {Number(row.noOfLayer ?? 0)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                            <div>{Number(row.layerPerPcs ?? 1)}</div>
                            <div className="text-[9px] font-sans text-slate-400">
                              PCS
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => setConfigModalRow(row)}
                              title="View Layer Configuration"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 cursor-pointer"
                            >
                              <ListChecks className="w-3.5 h-3.5" />
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                            <div>{Number(row.cutQty ?? row.returnQty ?? 0)}</div>
                            <div className="text-[9px] font-sans font-normal text-slate-400">
                              PCS
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Bundle details. */}
            {sizeDetails.length > 0 && (
              <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm space-y-3">
                <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                  Bundle details.
                </h2>

                <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                  <table className="w-full text-left border-collapse min-w-[920px]">
                    <thead>
                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                        <th className="py-2.5 px-3 text-center w-12">No.</th>
                        <th className="py-2.5 px-3 w-20">Size</th>
                        <th className="py-2.5 px-3 text-right">
                          <span className="inline-flex items-center gap-1 justify-end">
                            <Calculator className="w-3 h-3" />
                            Order Qty.
                          </span>
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          <span className="inline-flex items-center gap-1 justify-end">
                            <Calculator className="w-3 h-3" />
                            Pending Qty.
                          </span>
                        </th>
                        <th className="py-2.5 px-3 text-center w-20">
                          Detail.
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          <span className="inline-flex items-center gap-1 justify-end">
                            <Calculator className="w-3 h-3" />
                            Bundle Count.
                          </span>
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          <span className="inline-flex items-center gap-1 justify-end">
                            <Calculator className="w-3 h-3" />
                            Received Qty.
                          </span>
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          <span className="inline-flex items-center gap-1 justify-end">
                            <Calculator className="w-3 h-3" />
                            Short Qty.
                          </span>
                        </th>
                        <th className="py-2.5 px-3 text-right w-24">Rate.</th>
                        <th className="py-2.5 px-3 text-right">Amount.</th>
                        <th className="py-2.5 px-2 w-10 text-center" />
                        <th className="py-2.5 px-2 w-10 text-center">
                          <Printer className="w-3.5 h-3.5 mx-auto text-slate-400" />
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                      {sizeDetails.map((row, idx) => {
                        const hasEntries = (row.bundleEntries?.length || 0) > 0;
                        return (
                          <tr
                            key={idx}
                            className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                          >
                            <td className="py-2.5 px-3 text-center font-mono text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white">
                              {row.size}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                              <div>{row.orderQty}</div>
                              <div className="text-[9px] font-sans font-normal text-slate-400">
                                PCS
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                              <div>{row.pendingQty}</div>
                              <div className="text-[9px] font-sans font-normal text-slate-400">
                                PCS
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setBundleModalIdx(idx);
                                  setBundleDraft(
                                    Array.isArray(row.bundleEntries)
                                      ? row.bundleEntries.map((b) => ({ ...b }))
                                      : []
                                  );
                                }}
                                title="Manage Bundle Details"
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-full border cursor-pointer transition-colors ${
                                  hasEntries
                                    ? "border-rose-500 bg-rose-500/20 text-rose-500"
                                    : "border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
                                }`}
                              >
                                <ListChecks className="w-3.5 h-3.5" />
                              </button>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                              {row.bundleCount}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                              <div>{row.receivedQty}</div>
                              <div className="text-[9px] font-sans font-normal text-slate-400">
                                PCS
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                              <div>{row.shortQty}</div>
                              <div className="text-[9px] font-sans font-normal text-slate-400">
                                PCS
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={row.rate}
                                onChange={(e) =>
                                  updateSizeRow(idx, {
                                    rate: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-20 h-8 px-2 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                              ₹ {Number(row.amount || 0).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => removeSizeRow(idx)}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <button
                                type="button"
                                disabled={!isEditing}
                                onClick={() => {
                                  if (!isEditing) return;
                                  setPrintLabelData({
                                    size: row.size,
                                    qty: Number(
                                      row.receivedQty || row.orderQty || 0
                                    ),
                                  });
                                }}
                                className={`p-1.5 rounded-lg transition-colors ${
                                  isEditing
                                    ? "text-slate-400 hover:text-[#B88728] cursor-pointer"
                                    : "text-slate-300 dark:text-slate-600 opacity-50 cursor-not-allowed"
                                }`}
                                title={
                                  isEditing
                                    ? "Print Bundle Label"
                                    : "Save the record first to print labels"
                                }
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>

                    <tfoot>
                      <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                        <td colSpan={2} className="py-2.5 px-3">
                          Total. {sizeDetails.length}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                            Sum.
                          </span>
                          {sizeSums.orderQty.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                            Sum.
                          </span>
                          {sizeSums.pendingQty.toFixed(2)}
                        </td>
                        <td />
                        <td className="py-2.5 px-3 text-right font-mono">
                          <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                            Sum.
                          </span>
                          {sizeSums.bundleCount.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                            Sum.
                          </span>
                          {sizeSums.receivedQty.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                            Sum.
                          </span>
                          {sizeSums.shortQty.toFixed(2)}
                        </td>
                        <td />
                        <td className="py-2.5 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                          ₹ {sizeSums.amount.toFixed(2)}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            )}

            {/* 4. Bottom Footer Bar */}
            <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
                  {isEditing && (
                    <div className="flex items-center gap-2">
                      <label className="font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        Cutting Order Status.
                      </label>
                      <ThemeSelectDropdown
                        value={cuttingOrderStatus}
                        onChange={setCuttingOrderStatus}
                        options={CUTTING_ORDER_STATUS_OPTIONS}
                        placeholder="Status"
                        usePortal
                        className="w-28"
                        buttonClassName={`w-full justify-between h-9 px-3 text-xs font-bold rounded-xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                          cuttingOrderStatus === "Open"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : cuttingOrderStatus === "Closed"
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-amber-600 dark:text-amber-400"
                        }`}
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <label className="font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      Prepared By.
                    </label>
                    <input
                      type="text"
                      value={preparedBy}
                      onChange={(e) => setPreparedBy(e.target.value)}
                      placeholder="Prepared By"
                      className="h-9 w-36 px-3 text-xs font-semibold rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      Checked By.
                    </label>
                    <ThemeSelectDropdown
                      value={checkedBy}
                      onChange={setCheckedBy}
                      options={checkedByOptions}
                      placeholder="Select ..."
                      searchable
                      usePortal
                      className="w-36"
                      buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                    />
                  </div>

                  <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-xs">
                    <label className="font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      Remarks.
                    </label>
                    <input
                      type="text"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Write remarks"
                      className="w-full h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                  {isEditing && (
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={deleting || saving}
                      className="inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-5 rounded-xl sm:rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm transition-all shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{deleting ? "Deleting..." : "Delete"}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving || deleting}
                    className="inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-6 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] font-bold text-xs sm:text-sm transition-all shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {saving ? "Saving..." : isEditing ? "Update" : "Save"}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* 5. Slide-over Party Details Drawer */}
          <div
            className={`absolute inset-0 z-30 bg-black/10 dark:bg-black/60 backdrop-blur-sm transition-opacity duration-300 rounded-2xl sm:rounded-3xl ${
              partyDrawerOpen
                ? "opacity-100 pointer-events-auto"
                : "opacity-0 pointer-events-none"
            }`}
            onClick={() => setPartyDrawerOpen(false)}
          />
          <div
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-white/[0.08] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out overflow-hidden ${
              partyDrawerOpen
                ? "translate-x-0 pointer-events-auto"
                : "translate-x-full pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white tracking-tight whitespace-nowrap">
                Party Details
              </h2>

              <div className="flex items-center gap-1.5 sm:gap-2 ml-auto shrink-0">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Worksite Type
                </span>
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
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-6 space-y-4 custom-scrollbar">
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3.5 sm:p-4 space-y-3.5">
                <div className="space-y-1.5 relative" ref={partyDropdownRef}>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Select Master
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <button
                        type="button"
                        onClick={() => setPartyDropdownOpen((o) => !o)}
                        className={`w-full h-9 sm:h-10 px-3.5 flex items-center justify-between rounded-xl border text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer ${
                          partyDropdownOpen
                            ? "border-[#E8C16D] ring-2 ring-[#E8C16D]/30 bg-white dark:bg-[#171C28] text-slate-900 dark:text-white"
                            : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171C28] text-slate-900 dark:text-white"
                        }`}
                      >
                        <span className="truncate">
                          {selectedParty ? selectedParty.partyName : "Select..."}
                        </span>
                        <ChevronsUpDown className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLedgerModalOpen(true)}
                      className="h-9 w-9 sm:h-10 sm:w-10 border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#171C28] text-slate-700 dark:text-white hover:bg-slate-50 dark:hover:bg-white/[0.08] rounded-xl flex items-center justify-center shrink-0 shadow-2xs transition-all cursor-pointer"
                      title="Add New Master / Party"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  </div>

                  {partyDropdownOpen && (
                    <div className="absolute left-0 right-11 top-full mt-1.5 bg-white dark:bg-[#171C28] border border-slate-200 dark:border-white/[0.1] rounded-2xl shadow-2xl z-30 overflow-hidden">
                      <div className="p-2 border-b border-slate-100 dark:border-white/[0.06] flex items-center gap-2">
                        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                        <input
                          type="text"
                          autoFocus
                          value={partySearch}
                          onChange={(e) => setPartySearch(e.target.value)}
                          placeholder="Search master / party..."
                          className="w-full text-xs bg-transparent outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto p-1 custom-scrollbar">
                        {filteredParties.length === 0 ? (
                          <div className="py-5 text-center text-xs text-slate-400">
                            No party found
                          </div>
                        ) : (
                          filteredParties.map((p) => {
                            const isSelected = p.id === partyId;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setPartyId(p.id);
                                  setExistingPartyName(p.partyName);
                                  setPartyDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-[#E8C16D]/20 text-[#9c7014] dark:text-[#E8C16D] font-bold"
                                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                                }`}
                              >
                                <span className="truncate">{p.partyName}</span>
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 shrink-0" />
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="w-full h-20 sm:w-28 sm:h-28 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171C28] flex items-center justify-center shrink-0">
                    <User className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                  </div>
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171C28] px-3 py-2">
                      <div className="text-[10px] text-slate-400 font-medium">
                        Name
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">
                        {selectedParty?.partyName || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171C28] px-3 py-2">
                      <div className="text-[10px] text-slate-400 font-medium">
                        Mobile
                      </div>
                      <div className="text-xs font-bold font-mono text-slate-900 dark:text-white truncate mt-0.5">
                        {selectedParty?.mobile || "—"}
                      </div>
                    </div>
                    <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171C28] px-3 py-2">
                      <div className="text-[10px] text-slate-400 font-medium">
                        Address
                      </div>
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-0.5 line-clamp-2">
                        {selectedParty?.address || "—"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {selectedParty && (
                <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3.5 space-y-3">
                  <div className="flex items-center justify-end gap-2">
                    <div className="relative flex-1 max-w-[220px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={drawerLotSearch}
                        onChange={(e) => setDrawerLotSearch(e.target.value)}
                        placeholder="Global search..."
                        className="w-full h-8 pl-8 pr-3 text-xs rounded-full border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171C28] text-slate-900 dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawerLotSearch("")}
                      className="h-8 w-8 rounded-full border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171C28] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      title="Reset search"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171C28] custom-scrollbar">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-[#FEFAEE] dark:bg-[#0D1322] border-b border-slate-200 dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                        <tr>
                          <th className="py-2 px-2.5 text-center w-10">No.</th>
                          <th className="py-2 px-2.5 text-center w-16">
                            Select
                          </th>
                          <th className="py-2 px-2">Lot No.</th>
                          <th className="py-2 px-2.5 text-right">Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {filteredDrawerLots.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-6 text-center text-slate-400"
                            >
                              No lots found
                            </td>
                          </tr>
                        ) : (
                          filteredDrawerLots.map((l, idx) => {
                            const isSelected = selectedLots.some(
                              (s) => s.lotNo === l.lotNo
                            );
                            return (
                              <tr
                                key={l.lotNo}
                                className={`transition-colors ${
                                  isSelected
                                    ? "bg-[#FFF9EC] dark:bg-[#E8C16D]/10"
                                    : "hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                                }`}
                              >
                                <td className="py-2.5 px-2.5 text-center font-mono text-slate-400">
                                  {idx + 1}
                                </td>
                                <td className="py-2.5 px-2.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSelectLotFromDrawer(l.lotNo)
                                    }
                                    title={`Select ${l.lotNo}`}
                                    className={`inline-flex items-center justify-center w-7 h-7 rounded-full border cursor-pointer transition-colors ${
                                      isSelected
                                        ? "border-[#E8C16D] bg-[#E8C16D]/20 text-[#B88728] dark:text-[#E8C16D]"
                                        : "border-slate-200 dark:border-white/[0.15] text-slate-500 dark:text-slate-300 hover:border-[#E8C16D] hover:text-[#B88728] dark:hover:text-[#E8C16D]"
                                    }`}
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                  </button>
                                </td>
                                <td className="py-2.5 px-2">
                                  <div className="font-mono font-bold text-slate-900 dark:text-white">
                                    {l.lotNo}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                                    SKU. {l.productSku || "-"}
                                  </div>
                                </td>
                                <td className="py-2.5 px-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                                  <div>{l.totalQty || 0}</div>
                                  <div className="text-[9px] font-normal text-slate-400">
                                    PCS
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>

          <LedgerBookModal
            isOpen={ledgerModalOpen}
            onClose={() => setLedgerModalOpen(false)}
            onPartyCreated={(created: Party) => {
              const nextParty: CuttingPartyOption = {
                id: created.id,
                partyName: created.partyName,
                mobile: created.phone || "",
                address: [
                  created.addressLine1,
                  created.addressLine2,
                  created.city,
                  created.state,
                ]
                  .filter(Boolean)
                  .join(", "),
                gstin: created.gstin || "",
              };
              setParties((prev) => [nextParty, ...prev]);
              setPartyId(created.id);
              setExistingPartyName(created.partyName);
              setLedgerModalOpen(false);
            }}
          />

          {/* Bundle generation mode Modal */}
          {bundleModeModalOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
              onClick={() => setBundleModeModalOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#17191F] p-5 shadow-2xl space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-[#0A0E1A] dark:text-white">
                      Bundle generation mode
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Select the way production bundles will be generated.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBundleModeModalOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleConfirmBundleMode("Manual")}
                    className={`h-10 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      bundleMode === "Manual"
                        ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#23262F] text-[#0A0E1A] dark:text-white"
                        : "border-[#E7E0D2] dark:border-white/[0.15] bg-transparent text-[#0A0E1A] dark:text-white hover:border-[#E8C16D]"
                    }`}
                  >
                    Manual
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmBundleMode("Auto")}
                    className="h-10 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] dark:bg-white dark:hover:bg-slate-100 text-[#0A0E1A] text-xs font-bold transition-all cursor-pointer"
                  >
                    Auto
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Past Layer Configuration (Read Only) Modal */}
          {configModalRow &&
            (() => {
              const targetLots =
                selectedLots.length > 0
                  ? selectedLots
                  : configModalRow.lotNo
                    ? [
                        {
                          lotNo: configModalRow.lotNo,
                          productSku: configModalRow.productSku || "",
                        },
                      ]
                    : [];

              const sizeCols: string[] = [];
              const seenSizes = new Set<string>();
              for (const tl of targetLots) {
                const lotMeta = lots.find((l) => l.lotNo === tl.lotNo);
                for (const s of lotMeta?.sizes || []) {
                  const lbl = String(s.size || "").trim();
                  if (lbl && !seenSizes.has(lbl)) {
                    seenSizes.add(lbl);
                    sizeCols.push(lbl);
                  }
                }
              }
              if (sizeCols.length === 0) {
                ["S", "M", "L", "XL", "XXL"].forEach((s) => sizeCols.push(s));
              }

              const getCellVal = (lNo: string, sz: string): number => {
                const saved = configModalRow.sizeConfig?.[lNo]?.[sz];
                if (saved !== undefined) return Number(saved) || 0;
                const lotMeta = lots.find((l) => l.lotNo === lNo);
                const foundSize = lotMeta?.sizes?.find(
                  (x) => String(x.size || "").trim() === sz
                );
                return foundSize && Number(foundSize.qty) > 0 ? 1 : 0;
              };

              const colTotals: Record<string, number> = {};
              let grandTotal = 0;
              for (const sz of sizeCols) {
                const sum = targetLots.reduce(
                  (acc, tl) => acc + getCellVal(tl.lotNo, sz),
                  0
                );
                colTotals[sz] = sum;
                grandTotal += sum;
              }

              return (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
                  onClick={() => setConfigModalRow(null)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-3xl rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl overflow-hidden text-xs"
                  >
                    <div className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3 border-b border-[#E7E0D2]/60 dark:border-white/[0.08]">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white">
                          Past Layer Configuration (Read Only)
                        </h3>
                        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                          <span className="font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            Total: {grandTotal} units
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfigModalRow(null)}
                            className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <p className="w-full text-xs text-slate-500 dark:text-slate-400 mt-1">
                        View configured quantities for each size across
                        different production targets.
                      </p>
                    </div>

                    <div className="p-5">
                      <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#FEFAEE] dark:bg-[#0D1322] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[11px] font-bold">
                              <th className="py-2.5 px-3 text-center text-[#6A4D1D] dark:text-white">
                                Production Target
                              </th>
                              {sizeCols.map((sz) => (
                                <th
                                  key={sz}
                                  className={`py-2.5 px-3 text-center ${
                                    colTotals[sz] > 0
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-[#6A4D1D] dark:text-slate-300"
                                  }`}
                                >
                                  {sz}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E7E0D2]/50 dark:divide-white/[0.06]">
                            {targetLots.map((tl) => (
                              <tr key={tl.lotNo}>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                    {tl.lotNo}
                                  </span>{" "}
                                  <span className="text-slate-500 dark:text-slate-400">
                                    ({tl.productSku || "-"})
                                  </span>
                                </td>
                                {sizeCols.map((sz) => (
                                  <td
                                    key={sz}
                                    className="py-2 px-2 text-center"
                                  >
                                    <span className="inline-flex items-center justify-center w-11 h-8 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] font-mono font-bold text-[#0A0E1A] dark:text-white">
                                      {getCellVal(tl.lotNo, sz)}
                                    </span>
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0D1322] font-bold text-[#0A0E1A] dark:text-white">
                              <td className="py-2.5 px-3 text-center">Total</td>
                              {sizeCols.map((sz) => (
                                <td
                                  key={sz}
                                  className="py-2.5 px-3 text-center font-mono"
                                >
                                  {colTotals[sz]}
                                </td>
                              ))}
                            </tr>
                          </tfoot>
                        </table>
                      </div>

                      <div className="flex items-center justify-end pt-4">
                        <button
                          type="button"
                          onClick={() => setConfigModalRow(null)}
                          className="inline-flex items-center gap-1.5 h-8 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#171C28] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Close</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* Bundle Label Print Preview Overlay */}
          {printLabelData &&
            (() => {
              const lotNosText =
                selectedLots.map((l) => l.lotNo).join(", ") || "-";
              const skusText =
                selectedLots
                  .map((l) => l.productSku)
                  .filter(Boolean)
                  .join(", ") || "-";

              const handlePrintSticker = () => {
                const win = window.open("", "_blank", "width=440,height=340");
                if (!win) {
                  window.print();
                  return;
                }
                const bundleRow = printLabelData.bundleNo
                  ? `<div class="row"><span class="lbl">Bundle.</span><span class="val">${printLabelData.bundleNo}</span></div>`
                  : "";
                win.document.write(`<!doctype html><html><head><title>Bundle Label</title>
                  <style>
                    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #fff; color: #000; }
                    .card { border: 1px solid #e5e7eb; border-radius: 12px; padding: 18px 20px; width: 320px; }
                    .row { display: flex; gap: 16px; margin-bottom: 12px; align-items: baseline; }
                    .row:last-child { margin-bottom: 0; }
                    .lbl { font-size: 11px; color: #555; width: 62px; flex-shrink: 0; }
                    .val { font-size: 13px; font-weight: 700; word-break: break-word; }
                    .val.sm { font-size: 12px; font-weight: 600; }
                  </style></head><body>
                  <div class="card">
                    <div class="row"><span class="lbl">LotNo.</span><span class="val">${lotNosText}</span></div>
                    <div class="row"><span class="lbl">SKU.</span><span class="val sm">${skusText}</span></div>
                    <div class="row"><span class="lbl">Size.</span><span class="val">${printLabelData.size}</span></div>
                    ${bundleRow}
                    <div class="row"><span class="lbl">Qty.</span><span class="val">${printLabelData.qty} PCS</span></div>
                  </div>
                  <script>window.onload = function(){ window.print(); window.close(); };</script>
                  </body></html>`);
                win.document.close();
              };

              return (
                <div
                  className="fixed inset-0 z-[60] bg-[#18191D]/95 flex flex-col items-center justify-center p-4"
                  onClick={() => setPrintLabelData(null)}
                >
                  <div
                    className="fixed top-4 right-5 flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={handlePrintSticker}
                      className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-white text-[#0A0E1A] text-xs font-bold shadow-md hover:bg-slate-100 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintSticker}
                      title="Download / Save PDF"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          `LotNo: ${lotNosText} | SKU: ${skusText} | Size: ${printLabelData.size} | Qty: ${printLabelData.qty} PCS`
                        );
                        toast.success("Label details copied.");
                      }}
                      title="Copy Label Info"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintLabelData(null)}
                      title="Close"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div
                    className="flex flex-col items-center gap-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="h-8 px-4 rounded-full border border-white/15 bg-[#23252C] text-white text-xs font-semibold flex items-center">
                      Bundle Label
                    </div>

                    <div className="w-[320px] sm:w-[340px] rounded-2xl bg-white text-[#0A0E1A] p-6 shadow-2xl flex flex-col justify-center gap-3.5">
                      <div className="flex items-baseline gap-4">
                        <span className="text-[11px] text-slate-500 w-14 shrink-0">
                          LotNo.
                        </span>
                        <span className="text-sm font-bold font-mono break-all">
                          {lotNosText}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-4">
                        <span className="text-[11px] text-slate-500 w-14 shrink-0">
                          SKU.
                        </span>
                        <span className="text-xs font-semibold break-all">
                          {skusText}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-4">
                        <span className="text-[11px] text-slate-500 w-14 shrink-0">
                          Size.
                        </span>
                        <span className="text-xs font-bold">
                          {printLabelData.size}
                        </span>
                      </div>
                      {printLabelData.bundleNo && (
                        <div className="flex items-baseline gap-4">
                          <span className="text-[11px] text-slate-500 w-14 shrink-0">
                            Bundle.
                          </span>
                          <span className="text-xs font-mono font-bold">
                            {printLabelData.bundleNo}
                          </span>
                        </div>
                      )}
                      <div className="flex items-baseline gap-4">
                        <span className="text-[11px] text-slate-500 w-14 shrink-0">
                          Qty.
                        </span>
                        <span className="text-xs font-mono font-bold">
                          {printLabelData.qty} PCS
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* Bundle Details Modal */}
          {bundleModalIdx !== null &&
            sizeDetails[bundleModalIdx] &&
            (() => {
              const activeSizeRow = sizeDetails[bundleModalIdx];
              const addBlankBundle = () => {
                setBundleDraft((prev) => [
                  ...prev,
                  {
                    bundleNo: `BND-${prev.length + 1}`,
                    qty: 0,
                    shortQty: 0,
                    remark: "",
                  },
                ]);
              };
              const updateDraft = (
                bIdx: number,
                patch: Partial<CprSizeBundleEntry>
              ) => {
                setBundleDraft((prev) =>
                  prev.map((b, i) => (i === bIdx ? { ...b, ...patch } : b))
                );
              };
              const sumQty = bundleDraft.reduce(
                (s, b) => s + (Number(b.qty) || 0),
                0
              );
              const sumShort = bundleDraft.reduce(
                (s, b) => s + (Number(b.shortQty) || 0),
                0
              );
              const livePending = Math.max(
                0,
                Number(activeSizeRow.orderQty || 0) - sumQty - sumShort
              );

              return (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
                  onClick={() => setBundleModalIdx(null)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-xl rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#17191F] shadow-2xl overflow-hidden text-xs"
                  >
                    <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
                      <div>
                        <h3 className="text-base font-black text-[#0A0E1A] dark:text-white">
                          Bundle Details
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Manage bundle entries for{" "}
                          <span className="font-bold text-[#0A0E1A] dark:text-white">
                            Size {activeSizeRow.size}
                          </span>
                          . Press Enter in Qty field to add new bundle.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBundleModalIdx(null)}
                        className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="px-5 pb-5 space-y-3">
                      <div className="px-3.5 py-2.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#20232B] font-bold text-[#0A0E1A] dark:text-white">
                        Pending Qty.{" "}
                        <span className="text-[#B88728] dark:text-[#E8C16D] font-mono">
                          {livePending} Pcs
                        </span>
                      </div>

                      <div className="max-h-64 overflow-y-auto overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                          <thead className="sticky top-0 bg-[#FEFAEE] dark:bg-[#1D2028] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-slate-200 whitespace-nowrap">
                            <tr>
                              <th className="py-2.5 px-3 text-center w-12">
                                No.
                              </th>
                              <th className="py-2.5 px-3">Bundle No.</th>
                              <th className="py-2.5 px-3 text-right w-24">
                                Qty.
                              </th>
                              <th className="py-2.5 px-3 text-right w-24">
                                Short Qty.
                              </th>
                              <th className="py-2.5 px-3">Remark.</th>
                              <th className="py-2.5 px-2 w-10 text-center" />
                              <th className="py-2.5 px-3 text-center w-14">
                                Print
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E7E0D2]/50 dark:divide-white/[0.06]">
                            {bundleDraft.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="py-10 text-center">
                                  <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                                    <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                                      <ClipboardList className="w-5 h-5" />
                                    </div>
                                    <p className="text-xs font-medium">
                                      No data available
                                    </p>
                                  </div>
                                </td>
                              </tr>
                            ) : (
                              bundleDraft.map((b, bIdx) => (
                                <tr key={bIdx}>
                                  <td className="py-2 px-3 text-center font-mono text-slate-400">
                                    {bIdx + 1}
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="text"
                                      value={b.bundleNo}
                                      onChange={(e) =>
                                        updateDraft(bIdx, {
                                          bundleNo: e.target.value,
                                        })
                                      }
                                      className="w-24 h-7 px-2 text-xs font-mono font-bold rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                    />
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="number"
                                      min={0}
                                      step="any"
                                      value={b.qty}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          addBlankBundle();
                                        }
                                      }}
                                      onChange={(e) =>
                                        updateDraft(bIdx, {
                                          qty: parseFloat(e.target.value) || 0,
                                        })
                                      }
                                      className="w-20 h-7 px-2 text-xs text-right font-mono font-bold rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                    />
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="number"
                                      min={0}
                                      step="any"
                                      value={b.shortQty}
                                      onChange={(e) =>
                                        updateDraft(bIdx, {
                                          shortQty:
                                            parseFloat(e.target.value) || 0,
                                        })
                                      }
                                      className="w-20 h-7 px-2 text-xs text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                    />
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="text"
                                      value={b.remark}
                                      onChange={(e) =>
                                        updateDraft(bIdx, {
                                          remark: e.target.value,
                                        })
                                      }
                                      placeholder="-"
                                      className="w-24 h-7 px-2 text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                    />
                                  </td>
                                  <td className="py-2 px-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setBundleDraft((prev) =>
                                          prev.filter((_, i) => i !== bIdx)
                                        )
                                      }
                                      className="p-1 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                  <td className="py-2 px-2 text-center">
                                    <button
                                      type="button"
                                      disabled={!isEditing}
                                      onClick={() => {
                                        if (!isEditing) return;
                                        setPrintLabelData({
                                          size: activeSizeRow.size,
                                          bundleNo: b.bundleNo,
                                          qty: Number(b.qty || 0),
                                        });
                                      }}
                                      className={`p-1 rounded-lg transition-colors ${
                                        isEditing
                                          ? "text-slate-400 hover:text-[#B88728] cursor-pointer"
                                          : "text-slate-300 dark:text-slate-600 opacity-50 cursor-not-allowed"
                                      }`}
                                      title={
                                        isEditing
                                          ? "Print Bundle"
                                          : "Save the record first to print labels"
                                      }
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#1D2028] font-mono font-bold text-[#0A0E1A] dark:text-white">
                              <td colSpan={2} />
                              <td className="py-2 px-3 text-right">{sumQty}</td>
                              <td className="py-2 px-3 text-right">
                                {sumShort}
                              </td>
                              <td colSpan={3} />
                            </tr>
                          </tfoot>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <button
                          type="button"
                          onClick={addBlankBundle}
                          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-white text-[#0A0E1A] font-bold hover:bg-[#FFF3D6] dark:hover:bg-slate-100 cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>Add Bundle</span>
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setBundleModalIdx(null)}
                            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.15] bg-white dark:bg-[#23262F] text-[#0A0E1A] dark:text-white font-semibold hover:border-rose-300 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Close</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              updateSizeRow(bundleModalIdx, {
                                bundleEntries: bundleDraft,
                                bundleCount: bundleDraft.length,
                                receivedQty: Number(sumQty.toFixed(2)),
                                shortQty: Number(sumShort.toFixed(2)),
                              });
                              setBundleModalIdx(null);
                            }}
                            className="inline-flex items-center gap-1.5 h-8 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] dark:bg-white dark:hover:bg-slate-100 text-[#0A0E1A] font-bold shadow-xs cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* Bundle Label Print Preview Overlay */}
          {printLabelData &&
            (() => {
              const lotNosText =
                selectedLots.map((l) => l.lotNo).join(", ") || "-";
              const skusText =
                selectedLots
                  .map((l) => l.productSku)
                  .filter(Boolean)
                  .join(", ") || "-";

              const handlePrintSticker = () => {
                const win = window.open("", "_blank", "width=440,height=340");
                if (!win) {
                  window.print();
                  return;
                }
                const bundleRow = printLabelData.bundleNo
                  ? `<div class="row"><span class="lbl">Bundle.</span><span class="val">${printLabelData.bundleNo}</span></div>`
                  : "";
                win.document.write(`<!doctype html><html><head><title>Bundle Label</title>
                  <style>
                    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #fff; color: #000; }
                    .card { border: 1px solid #e5e7eb; border-radius: 12px; padding: 18px 20px; width: 320px; }
                    .row { display: flex; gap: 16px; margin-bottom: 12px; align-items: baseline; }
                    .row:last-child { margin-bottom: 0; }
                    .lbl { font-size: 11px; color: #555; width: 62px; flex-shrink: 0; }
                    .val { font-size: 13px; font-weight: 700; word-break: break-word; }
                    .val.sm { font-size: 12px; font-weight: 600; }
                  </style></head><body>
                  <div class="card">
                    <div class="row"><span class="lbl">LotNo.</span><span class="val">${lotNosText}</span></div>
                    <div class="row"><span class="lbl">SKU.</span><span class="val sm">${skusText}</span></div>
                    <div class="row"><span class="lbl">Size.</span><span class="val">${printLabelData.size}</span></div>
                    ${bundleRow}
                    <div class="row"><span class="lbl">Qty.</span><span class="val">${printLabelData.qty} PCS</span></div>
                  </div>
                  <script>window.onload = function(){ window.print(); window.close(); };</script>
                  </body></html>`);
                win.document.close();
              };

              return (
                <div
                  className="fixed inset-0 z-[60] bg-[#18191D]/95 flex flex-col items-center justify-center p-4"
                  onClick={() => setPrintLabelData(null)}
                >
                  <div
                    className="fixed top-4 right-5 flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={handlePrintSticker}
                      className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-white text-[#0A0E1A] text-xs font-bold shadow-md hover:bg-slate-100 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintSticker}
                      title="Download / Save PDF"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          `LotNo: ${lotNosText} | SKU: ${skusText} | Size: ${printLabelData.size} | Qty: ${printLabelData.qty} PCS`
                        );
                        toast.success("Label details copied.");
                      }}
                      title="Copy Label Info"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintLabelData(null)}
                      title="Close"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div
                    className="flex flex-col items-center gap-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="h-8 px-4 rounded-full border border-white/15 bg-[#23252C] text-white text-xs font-semibold flex items-center">
                      Bundle Label
                    </div>

                    <div className="w-[320px] sm:w-[340px] rounded-2xl bg-white text-[#0A0E1A] p-6 shadow-2xl flex flex-col justify-center gap-3.5">
                      <div className="flex items-baseline gap-4">
                        <span className="text-[11px] text-slate-500 w-14 shrink-0">
                          LotNo.
                        </span>
                        <span className="text-sm font-bold font-mono break-all">
                          {lotNosText}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-4">
                        <span className="text-[11px] text-slate-500 w-14 shrink-0">
                          SKU.
                        </span>
                        <span className="text-xs font-semibold break-all">
                          {skusText}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-4">
                        <span className="text-[11px] text-slate-500 w-14 shrink-0">
                          Size.
                        </span>
                        <span className="text-xs font-bold">
                          {printLabelData.size}
                        </span>
                      </div>
                      {printLabelData.bundleNo && (
                        <div className="flex items-baseline gap-4">
                          <span className="text-[11px] text-slate-500 w-14 shrink-0">
                            Bundle.
                          </span>
                          <span className="text-xs font-mono font-bold">
                            {printLabelData.bundleNo}
                          </span>
                        </div>
                      )}
                      <div className="flex items-baseline gap-4">
                        <span className="text-[11px] text-slate-500 w-14 shrink-0">
                          Qty.
                        </span>
                        <span className="text-xs font-mono font-bold">
                          {printLabelData.qty} PCS
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* Send to Job Work Modal */}
          {jobWorkModalOpen && (
            <div
              onClick={() => setJobWorkModalOpen(false)}
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden text-xs"
              >
                <div className="px-5 py-4 border-b border-[#E7E0D2]/70 dark:border-white/[0.08] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Send className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
                    <h3 className="text-sm font-bold text-[#0A0E1A] dark:text-white">
                      Send to Job Work
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setJobWorkModalOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-[#FAF8F4] dark:bg-[#080B11] border border-[#E7E0D2]/70 dark:border-white/[0.08]">
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">
                        Lot / SKU
                      </div>
                      <div className="font-bold text-[#0A0E1A] dark:text-white truncate">
                        {activeLotEntry?.lotNo || "-"}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {activeLotEntry?.productSku || "-"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">
                        Bundles
                      </div>
                      <div className="font-bold font-mono text-[#0A0E1A] dark:text-white">
                        {sizeSums.bundleCount ||
                          bundles.filter((b) => b.selected !== false).length}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">
                        Qty (PCS)
                      </div>
                      <div className="font-bold font-mono text-[#B88728] dark:text-[#E8C16D]">
                        {sizeSums.receivedQty || 0} PCS
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Process / Department
                      </label>
                      <ThemeSelectDropdown
                        value={jobWorkProcess}
                        onChange={setJobWorkProcess}
                        options={JOB_WORK_PROCESS_OPTIONS}
                        placeholder="Select Process"
                        usePortal
                        className="w-full"
                        buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Worksite Type
                      </label>
                      <ThemeSelectDropdown
                        value={jobWorkWorksite}
                        onChange={setJobWorkWorksite}
                        options={WORKSITE_OPTIONS}
                        placeholder="Worksite"
                        usePortal
                        className="w-full"
                        buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Job Work Party
                      </label>
                      <ThemeSelectDropdown
                        value={jobWorkPartyId}
                        onChange={setJobWorkPartyId}
                        options={parties.map((p) => ({
                          value: p.id,
                          label: p.partyName,
                        }))}
                        placeholder={existingPartyName || "Select Party"}
                        searchable
                        usePortal
                        className="w-full"
                        buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Dispatch Date
                      </label>
                      <DatePicker
                        value={jobWorkDate ? new Date(jobWorkDate) : undefined}
                        onChange={(_, str) => setJobWorkDate(str || todayIso())}
                        placeholder="YYYY-MM-DD"
                        dateFormat="yyyy-MM-dd"
                        className="w-full"
                        buttonClassName="h-9 px-3 rounded-xl text-xs font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Remarks
                    </label>
                    <input
                      type="text"
                      value={jobWorkRemarks}
                      onChange={(e) => setJobWorkRemarks(e.target.value)}
                      placeholder="Optional job work instructions..."
                      className="w-full h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>

                  {jobWorkDispatches.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Previous Job Work Dispatches ({jobWorkDispatches.length})
                      </div>
                      <div className="max-h-28 overflow-y-auto space-y-1.5">
                        {jobWorkDispatches.map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#080B11] border border-[#E7E0D2]/60 dark:border-white/[0.06]"
                          >
                            <div>
                              <span className="font-bold text-[#0A0E1A] dark:text-white">
                                {d.processName}
                              </span>{" "}
                              <span className="text-slate-500">
                                · {d.partyName} ({d.worksiteType})
                              </span>
                            </div>
                            <div className="text-right font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                              {d.qty} PCS · {d.dispatchDate}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="px-5 py-3.5 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] flex items-center justify-end gap-2 bg-[#FAF8F4]/60 dark:bg-[#080B11]/60">
                  <button
                    type="button"
                    onClick={() => setJobWorkModalOpen(false)}
                    className="h-9 px-4 rounded-xl border border-slate-200 dark:border-white/[0.1] text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSendJobWork}
                    disabled={sendingJobWork}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {sendingJobWork ? "Sending..." : "Confirm & Send"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
