"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  Layers,
  ListChecks,
  Paperclip,
  Pencil,
  Plus,
  PlusCircle,
  Printer,
  RefreshCw,
  Save,
  Search,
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
  CuttingMaterialOption,
  CuttingOrderRecord,
  CuttingPartyOption,
} from "./services/cuttingOrder.service";
import {
  CplrLayerRow,
  CplrLotEntry,
  CplrReturnMaterialRow,
  CplrTakaEntry,
  cuttingLayerReturnService,
} from "./services/cuttingLayerReturn.service";

function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fmtShortDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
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

export default function CreateCuttingLayerReturnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const recordId = searchParams.get("id");
  const isEditing = Boolean(recordId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [cplrNo, setCplrNo] = useState("CPLR/2026-2027/1");
  const [entryDate, setEntryDate] = useState(todayIso);
  const [worksiteType, setWorksiteType] = useState("In House");
  const [partyId, setPartyId] = useState("");
  const [existingPartyName, setExistingPartyName] = useState("");
  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("OrderOS User");
  const [checkedBy, setCheckedBy] = useState("");

  const [selectedLots, setSelectedLots] = useState<CplrLotEntry[]>([]);
  const [activeLotIdx, setActiveLotIdx] = useState(0);
  const [editingPastLayers, setEditingPastLayers] = useState(!isEditing);
  const [configModalIdx, setConfigModalIdx] = useState<number | null>(null);
  const [takaModalIdx, setTakaModalIdx] = useState<number | null>(null);
  const [takaDraft, setTakaDraft] = useState<CplrTakaEntry[]>([]);
  const [labelPreviewOpen, setLabelPreviewOpen] = useState(false);
  const [labelPreviewType, setLabelPreviewType] = useState<
    "Lot SKU Label" | "Remnant Taka Label"
  >("Lot SKU Label");
  const [layerDetails, setLayerDetails] = useState<CplrLayerRow[]>([]);
  const [returnMaterials, setReturnMaterials] = useState<
    CplrReturnMaterialRow[]
  >([]);

  // Slide-over Party Details Drawer
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [partyDropdownOpen, setPartyDropdownOpen] = useState(false);
  const [partySearch, setPartySearch] = useState("");
  const [drawerLotSearch, setDrawerLotSearch] = useState("");
  const [selectedDrawerLots, setSelectedDrawerLots] = useState<string[]>([]);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const partyDropdownRef = useRef<HTMLDivElement>(null);

  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [cuttingOrders, setCuttingOrders] = useState<CuttingOrderRecord[]>([]);
  const [materials, setMaterials] = useState<CuttingMaterialOption[]>([]);

  const loadMeta = useCallback(async () => {
    try {
      setLoading(true);
      const data = await cuttingLayerReturnService.getAll();
      setParties(data.parties || []);
      setLots(data.lots || []);
      setCuttingOrders(data.cuttingOrders || []);
      setMaterials(data.materials || []);

      if (recordId) {
        const existing = (data.records || []).find((r) => r.id === recordId);
        if (existing) {
          setCplrNo(existing.cplrNo);
          setEntryDate(
            existing.entryDate
              ? new Date(existing.entryDate).toISOString().split("T")[0]
              : todayIso()
          );
          setWorksiteType(existing.worksiteType || "In House");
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
          setSelectedDrawerLots(existingLots.map((l) => l.lotNo));
          setLayerDetails(
            Array.isArray(existing.layerDetails) ? existing.layerDetails : []
          );
          setReturnMaterials(
            Array.isArray(existing.returnMaterials)
              ? existing.returnMaterials
              : []
          );
          setRemarks(existing.remarks || "");
          setPreparedBy(
            existing.preparedBy || data.preparedBy || "OrderOS User"
          );
          setCheckedBy(existing.checkedBy || "");
        } else {
          toast.error("Layer & Return record not found.");
        }
      } else {
        setCplrNo(data.nextCplrNo || "CPLR/2026-2027/1");
        setPreparedBy(data.preparedBy || "OrderOS User");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Layer & Return options");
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

  const materialOptions: ThemeSelectOption[] = useMemo(
    () => materials.map((m) => ({ value: m.id, label: m.materialName })),
    [materials]
  );

  const checkedByOptions: ThemeSelectOption[] = useMemo(() => {
    const names = new Set<string>();
    if (preparedBy) names.add(preparedBy);
    for (const p of parties) {
      if (p.partyName) names.add(p.partyName);
    }
    return Array.from(names).map((n) => ({ value: n, label: n }));
  }, [parties, preparedBy]);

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

  const toggleDrawerLot = (chosenLotNo: string) => {
    setSelectedDrawerLots((prev) =>
      prev.includes(chosenLotNo)
        ? prev.filter((x) => x !== chosenLotNo)
        : [...prev, chosenLotNo]
    );
  };

  const toggleAllDrawerLots = () => {
    if (selectedDrawerLots.length === filteredDrawerLots.length) {
      setSelectedDrawerLots([]);
    } else {
      setSelectedDrawerLots(filteredDrawerLots.map((l) => l.lotNo));
    }
  };

  const handleDrawerConfirmLots = () => {
    if (selectedDrawerLots.length === 0) {
      toast.error("Please select at least one Lot.");
      return;
    }

    const nextLots: CplrLotEntry[] = selectedDrawerLots.map((lNo) => {
      const found = lots.find((l) => l.lotNo === lNo);
      const co = cuttingOrders.find((c) => c.lotNo === lNo);
      return {
        lotNo: lNo,
        productSku: found?.productSku || "",
        cuttingOrderNo: co?.orderNo,
      };
    });
    setSelectedLots(nextLots);

    // Populate Material Used & Return Detail from matching Cutting Orders
    const matAdditions: CplrReturnMaterialRow[] = [];
    const seenMat = new Set(returnMaterials.map((r) => r.materialName));
    for (const lNo of selectedDrawerLots) {
      const co = cuttingOrders.find((c) => c.lotNo === lNo);
      if (co && Array.isArray(co.items)) {
        for (const it of co.items) {
          if (it.materialName && !seenMat.has(it.materialName)) {
            seenMat.add(it.materialName);
            const issued = Number(
              it.issueQty || it.requiredQty || it.quantity || 0
            );
            const used = Number(it.requiredQty || 0);
            matAdditions.push({
              materialId: it.materialId,
              materialName: it.materialName,
              unit: it.unit || "KG",
              issuedQty: issued,
              usedQty: used,
              shortQty: 0,
              returnQty: 0,
              consumptionPerPcs: 0,
              balanceQty: Number(Math.max(0, issued - used).toFixed(2)),
              isReturned: false,
            });
          }
        }
      }
    }
    if (matAdditions.length > 0) {
      setReturnMaterials((prev) => [...prev, ...matAdditions]);
    }

    setPartyDrawerOpen(false);
  };

  const addLayerRow = () => {
    const firstLot = selectedLots[activeLotIdx] || selectedLots[0];
    setLayerDetails((prev) => [
      ...prev,
      {
        batchNo: `B-${prev.length + 1}`,
        receivedDate: new Date().toISOString(),
        lotNo: firstLot?.lotNo || "",
        productSku: firstLot?.productSku || "",
        materialId: "",
        materialName: "",
        unit: "KG",
        takaTukda: "",
        widthInch: 0,
        lengthMtr: 0,
        weightKg: 0,
        pcsPerLayer: 1,
        layerCount: 0,
        totalPcs: 0,
        usedQty: 0,
        shortQty: 0,
        balanceQty: 0,
      },
    ]);
    if (isEditing) setEditingPastLayers(true);
  };

  const handleSelectLayerMaterial = (idx: number, matId: string) => {
    const mat = materials.find((m) => m.id === matId);
    if (!mat) return;
    setLayerDetails((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              materialId: mat.id,
              materialName: mat.materialName,
              unit: mat.unit || "KG",
              widthInch: mat.width ?? row.widthInch ?? 0,
            }
          : row
      )
    );
  };

  const updateLayerRow = (idx: number, patch: Partial<CplrLayerRow>) => {
    setLayerDetails((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (patch.pcsPerLayer !== undefined || patch.layerCount !== undefined) {
          next.totalPcs =
            Number(next.pcsPerLayer || 0) * Number(next.layerCount || 0);
        }
        if (
          patch.weightKg !== undefined ||
          patch.lengthMtr !== undefined ||
          patch.usedQty !== undefined ||
          patch.shortQty !== undefined
        ) {
          const base =
            Number(next.weightKg || 0) > 0
              ? Number(next.weightKg || 0)
              : Number(next.lengthMtr || 0);
          next.balanceQty = Number(
            Math.max(
              0,
              base - Number(next.usedQty || 0) - Number(next.shortQty || 0)
            ).toFixed(2)
          );
        }
        return next;
      })
    );
  };

  const removeLayerRow = (idx: number) => {
    setLayerDetails((prev) => prev.filter((_, i) => i !== idx));
  };

  const summary = useMemo(() => {
    const batchSet = new Set(
      layerDetails.map((r) => String(r.batchNo || "").trim()).filter(Boolean)
    );
    const batches = batchSet.size > 0 ? batchSet.size : layerDetails.length;
    const totalLayers = layerDetails.reduce(
      (s, r) => s + (Number(r.layerCount ?? r.layers) || 0),
      0
    );
    const totalPcs = layerDetails.reduce(
      (s, r) => s + (Number(r.totalPcs ?? r.pcs) || 0),
      0
    );
    const totalUsedQty = layerDetails.reduce(
      (s, r) => s + (Number(r.usedQty) || 0),
      0
    );
    const totalShortQty = layerDetails.reduce(
      (s, r) => s + (Number(r.shortQty) || 0),
      0
    );
    return { batches, totalLayers, totalPcs, totalUsedQty, totalShortQty };
  }, [layerDetails]);

  const activeLotEntry = selectedLots[activeLotIdx] || selectedLots[0] || null;
  const activeLotMeta = useMemo(
    () =>
      activeLotEntry
        ? lots.find((l) => l.lotNo === activeLotEntry.lotNo) || null
        : null,
    [lots, activeLotEntry]
  );

  const updateReturnMaterialRow = (
    idx: number,
    patch: Partial<CplrReturnMaterialRow>
  ) => {
    setReturnMaterials((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        const issued = Number(next.issuedQty || 0);
        const used = Number(next.usedQty || 0);
        const shrt = Number(next.shortQty || 0);
        const ret = Number(next.returnQty || 0);
        next.balanceQty = Number(
          Math.max(0, issued - used - shrt - ret).toFixed(2)
        );
        next.consumptionPerPcs =
          summary.totalPcs > 0
            ? Number((used / summary.totalPcs).toFixed(3))
            : 0;
        return next;
      })
    );
  };

  const handleSave = async () => {
    if (selectedLots.length === 0 && layerDetails.length === 0) {
      toast.error("Please select a Party & Lot or add at least one Layer row.");
      return;
    }

    try {
      setSaving(true);
      const payload = {
        cplrNo,
        entryDate: entryDate
          ? new Date(`${entryDate}T00:00:00`).toISOString()
          : new Date().toISOString(),
        worksiteType,
        lotNo: selectedLots.map((l) => l.lotNo).join(", "),
        productSku: selectedLots.map((l) => l.productSku).join(", "),
        partyId: selectedParty?.id || partyId || null,
        partyName: selectedParty?.partyName || existingPartyName || null,
        partyMobile: selectedParty?.mobile || null,
        partyAddress: selectedParty?.address || null,
        partyGstin: selectedParty?.gstin || null,
        lots: selectedLots,
        layerDetails,
        returnMaterials,
        noOfBatch: summary.batches,
        noOfLayers: summary.totalLayers,
        noOfPcs: summary.totalPcs,
        remarks,
        preparedBy,
        checkedBy,
      };

      if (isEditing && recordId) {
        await cuttingLayerReturnService.update(recordId, payload);
        toast.success(`Layer & Return ${cplrNo} updated.`);
      } else {
        await cuttingLayerReturnService.create(payload);
        toast.success(`Layer & Return ${cplrNo} created.`);
      }
      router.push("/dashboard/production/in-house/cutting/layer-return");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Layer & Return record");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!isEditing || !recordId) return;
    if (!window.confirm(`Delete ${cplrNo}?`)) return;
    try {
      setDeleting(true);
      await cuttingLayerReturnService.remove(recordId);
      toast.success(`${cplrNo} deleted.`);
      router.push("/dashboard/production/in-house/cutting/layer-return");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete record");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title={
        isEditing
          ? `Edit Layer & Return (${cplrNo})`
          : "Layer & Material Return [ Cutting ]"
      }
    >
      <div className="space-y-4 font-sans min-w-0 w-full">
        {/* 1. Top Header Bar */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-[13.5px] sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight whitespace-nowrap">
                  Layer &amp; Material Return [ Cutting ]
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  In House • Cutting Layer &amp; Material Return
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto sm:ml-auto">
              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/dashboard/production/in-house/cutting/layer-return"
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer min-h-[40px] w-full sm:w-auto whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span>Back to List</span>
              </button>

              <div className="h-10 px-2 sm:px-3.5 rounded-xl sm:rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-[10.5px] sm:text-sm flex items-center justify-center whitespace-nowrap select-all w-full sm:w-auto">
                {cplrNo}
              </div>

              <div className="col-span-2 sm:col-span-1 w-full sm:w-36">
                <DatePicker
                  allowInput
                  value={entryDate}
                  onChange={(_, str) => setEntryDate(str || todayIso())}
                  placeholder="YYYY-MM-DD"
                  dateFormat="yyyy-MM-dd"
                  className="w-full"
                  buttonClassName="h-9 sm:h-10 px-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Worksite & Party Header Bar + Selected Lots */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!isEditing && (
              <div className="flex flex-wrap items-center gap-2">
                {selectedLots.map((l) => (
                  <span
                    key={l.lotNo}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-mono font-bold text-[#0A0E1A] dark:text-white"
                  >
                    <span>{l.lotNo}</span>
                    {l.productSku && (
                      <span className="text-slate-500 dark:text-slate-400 font-normal">
                        • {l.productSku}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}

            <div className="w-full xl:w-auto xl:ml-auto flex flex-col xl:inline-flex xl:flex-row xl:flex-nowrap items-stretch xl:items-center gap-2 xl:gap-2.5 px-3 py-2.5 xl:px-2.5 xl:py-1.5 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] shadow-xs">
              {selectedLots.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveLotIdx((i) =>
                      i <= 0 ? selectedLots.length - 1 : i - 1
                    )
                  }
                  className="hidden xl:inline-flex p-1 rounded-lg text-slate-500 hover:text-[#B88728] dark:hover:text-[#E8C16D] hover:bg-black/5 dark:hover:bg-white/[0.06] cursor-pointer"
                  title="Previous Lot"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}

              <div className="flex items-center justify-between xl:hidden">
                <button
                  type="button"
                  onClick={() => setPartyDrawerOpen(true)}
                  className="inline-flex items-center gap-2.5 cursor-pointer text-left"
                >
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] shrink-0">
                    <Shirt className="w-4 h-4" />
                  </div>
                  {selectedLots.length > 1 && (
                    <span className="text-[11px] font-mono font-bold text-[#0A0E1A] dark:text-white">
                      {activeLotIdx + 1}/{selectedLots.length}
                    </span>
                  )}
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
                </button>

                {selectedLots.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveLotIdx((i) =>
                          i <= 0 ? selectedLots.length - 1 : i - 1
                        )
                      }
                      className="p-1.5 rounded-lg border border-[#E8C16D]/40 bg-white/70 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="Previous Lot"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveLotIdx((i) =>
                          i >= selectedLots.length - 1 ? 0 : i + 1
                        )
                      }
                      className="p-1.5 rounded-lg border border-[#E8C16D]/40 bg-white/70 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="Next Lot"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPartyDrawerOpen(true)}
                className="grid grid-cols-2 sm:grid-cols-3 xl:inline-flex xl:flex-nowrap items-center gap-x-4 gap-y-2.5 xl:gap-2.5 cursor-pointer text-left w-full xl:w-auto"
              >
                <div className="hidden xl:flex w-8 h-8 rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] items-center justify-center text-[#B88728] dark:text-[#E8C16D] shrink-0">
                  <Shirt className="w-4 h-4" />
                </div>
                {selectedLots.length > 1 && (
                  <>
                    <span className="hidden xl:inline text-[11px] font-mono font-bold text-[#0A0E1A] dark:text-white px-0.5">
                      {activeLotIdx + 1}/{selectedLots.length}
                    </span>
                    <div className="hidden xl:block h-6 w-px bg-[#E8C16D]/30" />
                  </>
                )}
                {activeLotEntry && (
                  <>
                    <div className="hidden xl:block text-left leading-tight">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">
                        LOT NO.
                      </div>
                      <div className="text-[11px] font-bold font-mono text-[#0A0E1A] dark:text-white">
                        {activeLotEntry.lotNo}
                      </div>
                    </div>
                    <div className="hidden xl:block h-6 w-px bg-[#E8C16D]/30" />
                    <div className="col-span-2 sm:col-span-1 text-left leading-tight">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        SKU
                      </div>
                      <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white break-words xl:truncate xl:max-w-[140px]">
                        {activeLotEntry.productSku ||
                          activeLotMeta?.productSku ||
                          "-"}
                      </div>
                    </div>
                    <div className="hidden xl:block h-6 w-px bg-[#E8C16D]/30" />
                    <div className="text-left leading-tight">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        Category
                      </div>
                      <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white xl:truncate xl:max-w-[100px]">
                        {activeLotMeta?.category || "-"}
                      </div>
                    </div>
                    <div className="hidden xl:block h-6 w-px bg-[#E8C16D]/30" />
                    <div className="text-left leading-tight">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        Ref. Party
                      </div>
                      <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white xl:truncate xl:max-w-[120px]">
                        {activeLotMeta?.partyName || "-"}
                      </div>
                    </div>
                    <div className="hidden xl:block h-6 w-px bg-[#E8C16D]/30" />
                  </>
                )}
                <div className="text-left leading-tight">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Worksite
                  </div>
                  <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white">
                    {selectedParty || existingPartyName ? worksiteType : "—"}
                  </div>
                </div>
                <div className="hidden xl:block h-6 w-px bg-[#E8C16D]/30" />
                <div className="text-left leading-tight">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Party
                  </div>
                  <div className="text-[11px] font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-2 xl:truncate xl:max-w-[130px]">
                    {selectedParty?.partyName ||
                      existingPartyName ||
                      "Select Party"}
                  </div>
                </div>
              </button>

              {selectedLots.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveLotIdx((i) =>
                      i >= selectedLots.length - 1 ? 0 : i + 1
                    )
                  }
                  className="hidden xl:inline-flex p-1 rounded-lg text-slate-500 hover:text-[#B88728] dark:hover:text-[#E8C16D] hover:bg-black/5 dark:hover:bg-white/[0.06] cursor-pointer"
                  title="Next Lot"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* 3. Main Content Area (relative for slide-over Party Details drawer) */}
        <div
          className={`relative min-w-0 w-full overflow-x-clip ${
            partyDrawerOpen ? "min-h-[calc(100vh-235px)] sm:min-h-[580px]" : ""
          }`}
        >
          <div className="space-y-4">
          {/* Layer Details. / Past Layer Details. */}
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                  {isEditing ? "Past Layer Details." : "Layer Details."}
                </h2>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    isEditing
                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                      : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                  }`}
                >
                  {isEditing ? "Edit Mode" : "New Mode"}
                </span>
              </div>

              {isEditing && (
                <button
                  type="button"
                  onClick={addLayerRow}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#0A0E1A] dark:text-[#E8C16D] text-xs font-bold hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Add Batch</span>
                </button>
              )}
            </div>

            {isEditing && (
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono min-w-0">
                  {selectedLots.map((l) => {
                    const lotPcs = layerDetails
                      .filter((r) => r.lotNo === l.lotNo)
                      .reduce((s, r) => s + (Number(r.totalPcs ?? r.pcs) || 0), 0);
                    const metaQty =
                      lots.find((x) => x.lotNo === l.lotNo)?.totalQty || lotPcs;
                    return (
                      <span
                        key={l.lotNo}
                        className="text-slate-600 dark:text-slate-300"
                      >
                        <strong className="text-[#0A0E1A] dark:text-white">
                          {l.lotNo}
                        </strong>{" "}
                        -&gt;{" "}
                        <span className="font-bold text-[#B88728] dark:text-[#E8C16D]">
                          {metaQty} PCS
                        </span>
                      </span>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPastLayers((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                >
                  <Pencil className="w-3 h-3 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>{editingPastLayers ? "Done" : "Edit"}</span>
                </button>
              </div>
            )}

            <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
              {isEditing ? (
                <table className="w-full text-left border-collapse min-w-[1220px]">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-2.5 px-2.5 text-center w-10">No.</th>
                      <th className="py-2.5 px-2.5 w-20">Batch</th>
                      <th className="py-2.5 px-2.5 w-40">Received Date</th>
                      <th className="py-2.5 px-2.5 min-w-[170px]">Material Name.</th>
                      <th className="py-2.5 px-2.5 w-28">Taka / Tukda</th>
                      <th className="py-2.5 px-2.5 w-24 text-right">Width (inch).</th>
                      <th className="py-2.5 px-2.5 w-24 text-right">Length (mtr).</th>
                      <th className="py-2.5 px-2.5 w-24 text-right">Weight (kg).</th>
                      <th className="py-2.5 px-2.5 w-24 text-center">Configuration.</th>
                      <th className="py-2.5 px-2.5 w-24 text-right">Pcs / Layer.</th>
                      <th className="py-2.5 px-2.5 w-24 text-right">Layer Count.</th>
                      <th className="py-2.5 px-2.5 w-24 text-right">Total PCS.</th>
                      <th className="py-2.5 px-2.5 w-24 text-right">Used Qty.</th>
                      <th className="py-2.5 px-2.5 w-24 text-right">Short Qty.</th>
                      <th className="py-2.5 px-2 w-10 text-center" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {loading ? (
                      <tr>
                        <td colSpan={15} className="py-12 text-center text-slate-400">
                          Loading...
                        </td>
                      </tr>
                    ) : layerDetails.length === 0 ? (
                      <tr>
                        <td colSpan={15} className="py-12 text-center text-slate-400">
                          No data available
                        </td>
                      </tr>
                    ) : (
                      layerDetails.map((row, idx) => (
                        <tr
                          key={idx}
                          className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                        >
                          <td className="py-2.5 px-2.5 text-center font-mono text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {editingPastLayers ? (
                              <input
                                type="text"
                                value={row.batchNo || ""}
                                onChange={(e) =>
                                  updateLayerRow(idx, { batchNo: e.target.value })
                                }
                                className="w-16 h-7 px-1.5 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                              />
                            ) : (
                              row.batchNo || "-"
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {fmtDateTime(row.receivedDate || entryDate)}
                          </td>
                          <td className="py-2.5 px-2.5 font-semibold text-[#0A0E1A] dark:text-white">
                            {editingPastLayers ? (
                              <ThemeSelectDropdown
                                value={row.materialId || ""}
                                onChange={(v) => handleSelectLayerMaterial(idx, v)}
                                options={materialOptions}
                                placeholder={row.materialName || "Select Material..."}
                                searchable
                                usePortal
                                className="w-44"
                                buttonClassName="w-full justify-between h-7 px-2 text-xs rounded-lg border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                              />
                            ) : (
                              row.materialName || "-"
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[#0A0E1A] dark:text-white">
                            {editingPastLayers ? (
                              <input
                                type="text"
                                value={row.takaTukda || ""}
                                onChange={(e) =>
                                  updateLayerRow(idx, { takaTukda: e.target.value })
                                }
                                className="w-20 h-7 px-1.5 text-xs rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                              />
                            ) : (
                              row.takaTukda || "-"
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono text-[#0A0E1A] dark:text-white">
                            {editingPastLayers ? (
                              <input
                                type="number"
                                step="any"
                                value={row.widthInch ?? 0}
                                onChange={(e) =>
                                  updateLayerRow(idx, {
                                    widthInch: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-16 h-7 px-1.5 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                              />
                            ) : (
                              row.widthInch ?? 0
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono text-[#0A0E1A] dark:text-white">
                            {editingPastLayers ? (
                              <input
                                type="number"
                                step="any"
                                value={row.lengthMtr ?? 0}
                                onChange={(e) =>
                                  updateLayerRow(idx, {
                                    lengthMtr: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-16 h-7 px-1.5 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                              />
                            ) : (
                              row.lengthMtr ?? 0
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono text-[#0A0E1A] dark:text-white">
                            {editingPastLayers ? (
                              <input
                                type="number"
                                step="any"
                                value={row.weightKg ?? 0}
                                onChange={(e) =>
                                  updateLayerRow(idx, {
                                    weightKg: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-16 h-7 px-1.5 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                              />
                            ) : (
                              row.weightKg ?? 0
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => setConfigModalIdx(idx)}
                              title="View Layer Configuration"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 cursor-pointer"
                            >
                              <ListChecks className="w-3.5 h-3.5" />
                            </button>
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono text-[#0A0E1A] dark:text-white">
                            {editingPastLayers ? (
                              <input
                                type="number"
                                step="any"
                                value={row.pcsPerLayer ?? 1}
                                onChange={(e) =>
                                  updateLayerRow(idx, {
                                    pcsPerLayer: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-16 h-7 px-1.5 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                              />
                            ) : (
                              row.pcsPerLayer ?? 1
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {editingPastLayers ? (
                              <input
                                type="number"
                                step="any"
                                value={row.layerCount ?? 0}
                                onChange={(e) =>
                                  updateLayerRow(idx, {
                                    layerCount: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-16 h-7 px-1.5 text-xs text-right font-mono font-bold rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                              />
                            ) : (
                              row.layerCount ?? row.layers ?? 0
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                            {Number(row.totalPcs ?? row.pcs ?? 0)}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {editingPastLayers ? (
                              <input
                                type="number"
                                step="any"
                                value={row.usedQty ?? 0}
                                onChange={(e) =>
                                  updateLayerRow(idx, {
                                    usedQty: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-16 h-7 px-1.5 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                              />
                            ) : (
                              <div>
                                <div>{Number(row.usedQty || 0)}</div>
                                <div className="text-[9px] font-sans font-normal text-slate-400 uppercase">
                                  {row.unit || "MTR"}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {editingPastLayers ? (
                              <input
                                type="number"
                                step="any"
                                value={row.shortQty ?? 0}
                                onChange={(e) =>
                                  updateLayerRow(idx, {
                                    shortQty: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-16 h-7 px-1.5 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                              />
                            ) : (
                              <div>
                                <div>{Number(row.shortQty || 0)}</div>
                                <div className="text-[9px] font-sans font-normal text-slate-400 uppercase">
                                  {row.unit || "MTR"}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            {editingPastLayers ? (
                              <button
                                type="button"
                                onClick={() => removeLayerRow(idx)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setEditingPastLayers(true)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#B88728] cursor-pointer"
                                title="View / Edit row"
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                      <td colSpan={10} className="py-2.5 px-3">
                        Total. {layerDetails.length}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono">
                        {summary.totalLayers}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                        {summary.totalPcs}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono">
                        {summary.totalUsedQty.toFixed(3)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono">
                        {summary.totalShortQty.toFixed(2)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              ) : (
              <table className="w-full text-left border-collapse min-w-[1140px]">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="py-2.5 px-2.5 text-center w-10">No.</th>
                    <th className="py-2.5 px-2.5 min-w-[190px]">Material Name.</th>
                    <th className="py-2.5 px-2.5 w-20 text-center">Unit.</th>
                    <th className="py-2.5 px-2.5 w-28">Taka / Tukda</th>
                    <th className="py-2.5 px-2.5 w-24 text-right">Width (inch).</th>
                    <th className="py-2.5 px-2.5 w-24 text-right">Length (mtr).</th>
                    <th className="py-2.5 px-2.5 w-24 text-right">Weight (kg).</th>
                    <th className="py-2.5 px-2.5 w-24 text-right">Pcs / Layer.</th>
                    <th className="py-2.5 px-2.5 w-24 text-right">Layer Count.</th>
                    <th className="py-2.5 px-2.5 w-24 text-right">Total PCS.</th>
                    <th className="py-2.5 px-2.5 w-24 text-right">Used Qty.</th>
                    <th className="py-2.5 px-2.5 w-24 text-right">Short Qty.</th>
                    <th className="py-2.5 px-2.5 w-24 text-right">Balance Qty.</th>
                    <th className="py-2.5 px-2 w-10 text-center" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                  {loading ? (
                    <tr>
                      <td colSpan={14} className="py-12 text-center text-slate-400">
                        Loading...
                      </td>
                    </tr>
                  ) : layerDetails.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="py-12 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                            <ClipboardList className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-medium">
                            No data available
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    layerDetails.map((row, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-2 px-2.5 text-center font-mono text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-2">
                          <ThemeSelectDropdown
                            value={row.materialId || ""}
                            onChange={(v) => handleSelectLayerMaterial(idx, v)}
                            options={materialOptions}
                            placeholder={row.materialName || "Select Material..."}
                            searchable
                            searchPlaceholder="Search material..."
                            usePortal
                            className="w-full"
                            buttonClassName="w-full justify-between h-8 px-2 text-xs rounded-lg border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                          />
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-slate-500">
                          {row.unit || "KG"}
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={row.takaTukda || ""}
                            onChange={(e) =>
                              updateLayerRow(idx, { takaTukda: e.target.value })
                            }
                            placeholder="Taka/Tukda"
                            className="w-full h-8 px-2 text-xs rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.widthInch ?? 0}
                            onChange={(e) =>
                              updateLayerRow(idx, {
                                widthInch: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full h-8 px-2 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.lengthMtr ?? 0}
                            onChange={(e) =>
                              updateLayerRow(idx, {
                                lengthMtr: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full h-8 px-2 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.weightKg ?? 0}
                            onChange={(e) =>
                              updateLayerRow(idx, {
                                weightKg: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full h-8 px-2 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.pcsPerLayer ?? 1}
                            onChange={(e) =>
                              updateLayerRow(idx, {
                                pcsPerLayer: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full h-8 px-2 text-xs text-right font-mono font-bold rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.layerCount ?? 0}
                            onChange={(e) =>
                              updateLayerRow(idx, {
                                layerCount: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full h-8 px-2 text-xs text-right font-mono font-bold rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                          {Number(row.totalPcs ?? row.pcs ?? 0)}
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.usedQty ?? 0}
                            onChange={(e) =>
                              updateLayerRow(idx, {
                                usedQty: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full h-8 px-2 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.shortQty ?? 0}
                            onChange={(e) =>
                              updateLayerRow(idx, {
                                shortQty: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full h-8 px-2 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono text-slate-500 dark:text-slate-300">
                          {Number(row.balanceQty || 0).toFixed(2)}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => removeLayerRow(idx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              )}
            </div>

            {!isEditing && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={addLayerRow}
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#0A0E1A] dark:text-[#E8C16D] text-xs font-bold hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayerDetails([])}
                    className="inline-flex items-center h-8 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-rose-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="flex items-center gap-4 text-xs font-bold text-[#0A0E1A] dark:text-white">
                  <span>
                    Total Layer Count.{" "}
                    <span className="font-mono">{summary.totalLayers}</span>
                  </span>
                  <span>
                    Total PCS.{" "}
                    <span className="font-mono text-[#B88728] dark:text-[#E8C16D]">
                      {summary.totalPcs}
                    </span>
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Material Used & Return Detail. */}
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm space-y-3">
            <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">
              Material Used &amp; Return Detail.
            </h2>

            <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="py-2.5 px-3 text-center w-12">No.</th>
                    <th className="py-2.5 px-3 min-w-[200px]">Material Name.</th>
                    <th className="py-2.5 px-3 w-28 text-right">Issued Qty.</th>
                    <th className="py-2.5 px-3 w-28 text-right">Used Qty.</th>
                    <th className="py-2.5 px-3 w-28 text-right">Short Qty.</th>
                    <th className="py-2.5 px-3 w-28 text-right">Return Qty.</th>
                    <th className="py-2.5 px-3 w-36 text-right">
                      Consumption / Pcs.
                    </th>
                    <th className="py-2.5 px-3 w-28 text-right">Balance Qty.</th>
                    <th className="py-2.5 px-3 w-20 text-center">Return.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                  {returnMaterials.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                            <ClipboardList className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-medium">
                            No data available
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    returnMaterials.map((row, idx) => {
                      const isRowEditable = !isEditing;
                      const unitLabel = row.unit || "MTR";
                      return (
                        <tr
                          key={idx}
                          className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                        >
                          <td className="py-2.5 px-3 text-center font-mono text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white">
                            {row.materialName}
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            {isRowEditable ? (
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={row.issuedQty}
                                onChange={(e) =>
                                  updateReturnMaterialRow(idx, {
                                    issuedQty: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full h-8 px-2 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                            ) : (
                              <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                <div>{Number(row.issuedQty || 0)}</div>
                                <div className="text-[9px] font-sans font-normal text-slate-400 uppercase">
                                  {unitLabel}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            {isRowEditable ? (
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={row.usedQty}
                                onChange={(e) =>
                                  updateReturnMaterialRow(idx, {
                                    usedQty: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full h-8 px-2 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                            ) : (
                              <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                <div>{Number(row.usedQty || 0)}</div>
                                <div className="text-[9px] font-sans font-normal text-slate-400 uppercase">
                                  {unitLabel}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            {isRowEditable ? (
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={row.shortQty}
                                onChange={(e) =>
                                  updateReturnMaterialRow(idx, {
                                    shortQty: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full h-8 px-2 text-xs text-right font-mono rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                            ) : (
                              <div className="font-mono font-bold text-rose-500">
                                <div>{Number(row.shortQty || 0)}</div>
                                <div className="text-[9px] font-sans font-normal text-slate-400 uppercase">
                                  {unitLabel}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            {isRowEditable ? (
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={row.returnQty}
                                onChange={(e) =>
                                  updateReturnMaterialRow(idx, {
                                    returnQty: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full h-8 px-2 text-xs text-right font-mono font-bold rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#B88728] dark:text-[#E8C16D] outline-none focus:border-[#E8C16D]"
                              />
                            ) : (
                              <div className="font-mono font-bold text-emerald-500">
                                <div>{Number(row.returnQty || 0)}</div>
                                <div className="text-[9px] font-sans font-normal text-slate-400 uppercase">
                                  {unitLabel}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-500 dark:text-slate-300">
                            {Number(row.consumptionPerPcs || 0).toFixed(2)}{" "}
                            <span className="text-[10px] text-slate-400">
                              {unitLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            <div>{Number(row.balanceQty || 0)}</div>
                            <div className="text-[9px] font-sans font-normal text-slate-400 uppercase">
                              {unitLabel}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isEditing ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setTakaModalIdx(idx);
                                  setTakaDraft(
                                    Array.isArray(row.takaDetails)
                                      ? row.takaDetails.map((t) => ({ ...t }))
                                      : []
                                  );
                                }}
                                title="Manage Taka Details"
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-full border cursor-pointer transition-colors ${
                                  (row.takaDetails?.length || 0) > 0
                                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                                    : "border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#080B11] text-slate-500 dark:text-slate-300 hover:border-[#E8C16D]"
                                }`}
                              >
                                <ListChecks className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <input
                                type="checkbox"
                                checked={Boolean(row.isReturned)}
                                onChange={(e) =>
                                  updateReturnMaterialRow(idx, {
                                    isReturned: e.target.checked,
                                  })
                                }
                                className="h-4 w-4 rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                              />
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Bottom Footer Bar */}
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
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
                          <th className="py-2 px-2.5 text-center w-9">No.</th>
                          <th className="py-2 px-2 w-8 text-center">
                            <input
                              type="checkbox"
                              checked={
                                filteredDrawerLots.length > 0 &&
                                selectedDrawerLots.length ===
                                  filteredDrawerLots.length
                              }
                              onChange={toggleAllDrawerLots}
                              className="h-3.5 w-3.5 rounded accent-[#E8C16D] cursor-pointer"
                            />
                          </th>
                          <th className="py-2 px-2">Lot No.</th>
                          <th className="py-2 px-2 text-right">Date.</th>
                          <th className="py-2 px-2.5 text-right">Qty.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {filteredDrawerLots.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-6 text-center text-slate-400"
                            >
                              No lots found
                            </td>
                          </tr>
                        ) : (
                          filteredDrawerLots.map((l, idx) => {
                            const checked = selectedDrawerLots.includes(
                              l.lotNo
                            );
                            return (
                              <tr
                                key={l.lotNo}
                                onClick={() => toggleDrawerLot(l.lotNo)}
                                className={`cursor-pointer transition-colors ${
                                  checked
                                    ? "bg-[#FFF9EC] dark:bg-[#E8C16D]/10"
                                    : "hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                                }`}
                              >
                                <td className="py-2 px-2.5 text-center font-mono text-slate-400">
                                  {idx + 1}
                                </td>
                                <td
                                  className="py-2 px-2 text-center"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleDrawerLot(l.lotNo)}
                                    className="h-3.5 w-3.5 rounded accent-[#E8C16D] cursor-pointer"
                                  />
                                </td>
                                <td className="py-2 px-2">
                                  <div className="font-mono font-bold text-slate-900 dark:text-white">
                                    {l.lotNo}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                                    SKU. {l.productSku || "-"}
                                  </div>
                                </td>
                                <td className="py-2 px-2 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                  {fmtShortDate(l.startDate)}
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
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

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleDrawerConfirmLots}
                      className="inline-flex items-center gap-1.5 h-8 px-4 rounded-full bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold shadow-sm cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>OK</span>
                    </button>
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

          {/* Past Layer Configuration Modal */}
          {configModalIdx !== null &&
            layerDetails[configModalIdx] &&
            (() => {
              const activeRow = layerDetails[configModalIdx];
              const targetLots =
                selectedLots.length > 0
                  ? selectedLots
                  : activeRow.lotNo
                    ? [
                        {
                          lotNo: activeRow.lotNo,
                          productSku: activeRow.productSku || "",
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
                const saved = activeRow.sizeConfig?.[lNo]?.[sz];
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
                  onClick={() => setConfigModalIdx(null)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-3xl rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl overflow-hidden text-xs"
                  >
                    <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-[#E7E0D2]/60 dark:border-white/[0.08]">
                      <div>
                        <h3 className="text-base font-black text-[#0A0E1A] dark:text-white">
                          {editingPastLayers
                            ? "Layer Configuration"
                            : "Past Layer Configuration (Read Only)"}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          View configured quantities for each size across
                          different production targets.
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                          Total: {grandTotal} units
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfigModalIdx(null)}
                          className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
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
                                {sizeCols.map((sz) => {
                                  const val = getCellVal(tl.lotNo, sz);
                                  return (
                                    <td
                                      key={sz}
                                      className="py-2 px-2 text-center"
                                    >
                                      {editingPastLayers ? (
                                        <input
                                          type="number"
                                          min={0}
                                          value={val}
                                          onChange={(e) => {
                                            const nextVal =
                                              parseInt(e.target.value, 10) || 0;
                                            const prevCfg =
                                              activeRow.sizeConfig || {};
                                            updateLayerRow(configModalIdx, {
                                              sizeConfig: {
                                                ...prevCfg,
                                                [tl.lotNo]: {
                                                  ...(prevCfg[tl.lotNo] || {}),
                                                  [sz]: nextVal,
                                                },
                                              },
                                            });
                                          }}
                                          className="w-11 h-8 text-center font-mono font-bold rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                        />
                                      ) : (
                                        <span className="inline-flex items-center justify-center w-11 h-8 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] font-mono font-bold text-[#0A0E1A] dark:text-white">
                                          {val}
                                        </span>
                                      )}
                                    </td>
                                  );
                                })}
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

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              toast.info("CAD Program upload is optional.")
                            }
                            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#171C28] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-[#E8C16D] cursor-pointer"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>Upload CAD Program</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setConfigModalIdx(null)}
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

          {/* Label Print Preview Overlay (Lot SKU Label / Remnant Taka Label) */}
          {labelPreviewOpen &&
            (() => {
              const lotNosText =
                selectedLots.map((l) => l.lotNo).join(",") || "-";
              const skusText =
                selectedLots
                  .map((l) => l.productSku)
                  .filter(Boolean)
                  .join(",") || "-";
              const activeMat =
                takaModalIdx !== null ? returnMaterials[takaModalIdx] : null;
              const takaSummary =
                takaDraft
                  .map((t) => `${t.takaNo} (${t.qty})`)
                  .join(", ") || "-";

              const handlePrintLabel = () => {
                const win = window.open("", "_blank", "width=440,height=340");
                if (!win) {
                  window.print();
                  return;
                }
                const extraRow =
                  labelPreviewType === "Remnant Taka Label" && activeMat
                    ? `<div class="row"><span class="lbl">Material.</span><span class="val">${activeMat.materialName}</span></div>
                       <div class="row"><span class="lbl">Taka.</span><span class="val">${takaSummary}</span></div>`
                    : "";
                win.document.write(`<!doctype html><html><head><title>${labelPreviewType}</title>
                  <style>
                    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #fff; color: #000; }
                    .card { border: 1px solid #e5e7eb; border-radius: 12px; padding: 18px 20px; width: 320px; }
                    .row { display: flex; gap: 16px; margin-bottom: 14px; align-items: baseline; }
                    .row:last-child { margin-bottom: 0; }
                    .lbl { font-size: 11px; color: #555; width: 62px; flex-shrink: 0; }
                    .val { font-size: 13px; font-weight: 700; word-break: break-word; }
                    .val.sm { font-size: 12px; font-weight: 600; }
                  </style></head><body>
                  <div class="card">
                    <div class="row"><span class="lbl">LotNo.</span><span class="val">${lotNosText}</span></div>
                    <div class="row"><span class="lbl">SKU.</span><span class="val sm">${skusText}</span></div>
                    ${extraRow}
                  </div>
                  <script>window.onload = function(){ window.print(); window.close(); };</script>
                  </body></html>`);
                win.document.close();
              };

              return (
                <div
                  className="fixed inset-0 z-[60] bg-[#18191D]/95 flex flex-col items-center justify-center p-4"
                  onClick={() => setLabelPreviewOpen(false)}
                >
                  {/* Top-Right Toolbar */}
                  <div
                    className="fixed top-4 right-5 flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={handlePrintLabel}
                      className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-white text-[#0A0E1A] text-xs font-bold shadow-md hover:bg-slate-100 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintLabel}
                      title="Download / Save PDF"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          `LotNo: ${lotNosText} | SKU: ${skusText}`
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
                      onClick={() => setLabelPreviewOpen(false)}
                      title="Close"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Center Label Selector + White Sticker Card */}
                  <div
                    className="flex flex-col items-center gap-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      value={labelPreviewType}
                      onChange={(e) =>
                        setLabelPreviewType(
                          e.target.value as
                            | "Lot SKU Label"
                            | "Remnant Taka Label"
                        )
                      }
                      className="h-8 px-3.5 rounded-full border border-white/15 bg-[#23252C] text-white text-xs font-semibold outline-none cursor-pointer"
                    >
                      <option value="Lot SKU Label">Lot SKU Label</option>
                      <option value="Remnant Taka Label">
                        Remnant Taka Label
                      </option>
                    </select>

                    <div className="w-[320px] sm:w-[340px] min-h-[170px] rounded-2xl bg-white text-[#0A0E1A] p-6 shadow-2xl flex flex-col justify-center gap-5">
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
                      {labelPreviewType === "Remnant Taka Label" &&
                        activeMat && (
                          <>
                            <div className="flex items-baseline gap-4">
                              <span className="text-[11px] text-slate-500 w-14 shrink-0">
                                Material.
                              </span>
                              <span className="text-xs font-bold break-all">
                                {activeMat.materialName}
                              </span>
                            </div>
                            <div className="flex items-baseline gap-4">
                              <span className="text-[11px] text-slate-500 w-14 shrink-0">
                                Taka.
                              </span>
                              <span className="text-xs font-mono break-all">
                                {takaSummary}
                              </span>
                            </div>
                          </>
                        )}
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* Taka Details Modal */}
          {takaModalIdx !== null &&
            returnMaterials[takaModalIdx] &&
            (() => {
              const activeMat = returnMaterials[takaModalIdx];
              const addBlankTaka = () => {
                setTakaDraft((prev) => [
                  ...prev,
                  {
                    selected: false,
                    takaNo: `T-${prev.length + 1}`,
                    issuedTaka: "",
                    qty: 0,
                    returnType: "Full",
                    basket: "",
                    rackAddress: "",
                    autoQc: false,
                  },
                ]);
              };
              const updateTaka = (
                tIdx: number,
                patch: Partial<CplrTakaEntry>
              ) => {
                setTakaDraft((prev) =>
                  prev.map((t, i) => (i === tIdx ? { ...t, ...patch } : t))
                );
              };
              const allSelected =
                takaDraft.length > 0 && takaDraft.every((t) => t.selected);

              return (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
                  onClick={() => setTakaModalIdx(null)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-3xl rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl overflow-hidden text-xs"
                  >
                    <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-[#E7E0D2]/60 dark:border-white/[0.08]">
                      <div>
                        <h3 className="text-base font-black text-[#0A0E1A] dark:text-white">
                          Taka Details
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Manage taka entries for{" "}
                          <span className="font-semibold text-[#0A0E1A] dark:text-white">
                            {activeMat.materialName}
                          </span>
                          . Press Enter in Qty field to add new taka.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTakaModalIdx(null)}
                        className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-5 space-y-3">
                      <div className="max-h-72 overflow-y-auto overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] custom-scrollbar">
                        <table className="w-full text-left border-collapse min-w-[660px]">
                          <thead className="sticky top-0 bg-[#FEFAEE] dark:bg-[#0D1322] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-slate-200 whitespace-nowrap">
                            <tr>
                              <th className="py-2.5 px-2.5 w-8 text-center">
                                <input
                                  type="checkbox"
                                  checked={allSelected}
                                  onChange={(e) =>
                                    setTakaDraft((prev) =>
                                      prev.map((t) => ({
                                        ...t,
                                        selected: e.target.checked,
                                      }))
                                    )
                                  }
                                  className="h-3.5 w-3.5 rounded accent-[#E8C16D] cursor-pointer"
                                />
                              </th>
                              <th className="py-2.5 px-2.5">Taka No.</th>
                              <th className="py-2.5 px-2.5">Issued Taka.</th>
                              <th className="py-2.5 px-2.5 text-right">Qty.</th>
                              <th className="py-2.5 px-2.5">Return Type.</th>
                              <th className="py-2.5 px-2.5">Basket.</th>
                              <th className="py-2.5 px-2.5">Rack Address.</th>
                              <th className="py-2.5 px-2.5 text-center">
                                Auto QC.
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E7E0D2]/50 dark:divide-white/[0.06]">
                            {takaDraft.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={8}
                                  className="py-6 text-center text-slate-400"
                                >
                                  No taka entries yet. Click &quot;Add Taka&quot;
                                  below.
                                </td>
                              </tr>
                            ) : (
                              takaDraft.map((t, tIdx) => (
                                <tr key={tIdx}>
                                  <td className="py-2 px-2.5 text-center">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(t.selected)}
                                      onChange={(e) =>
                                        updateTaka(tIdx, {
                                          selected: e.target.checked,
                                        })
                                      }
                                      className="h-3.5 w-3.5 rounded accent-[#E8C16D] cursor-pointer"
                                    />
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="text"
                                      value={t.takaNo}
                                      onChange={(e) =>
                                        updateTaka(tIdx, {
                                          takaNo: e.target.value,
                                        })
                                      }
                                      className="w-24 h-7 px-2 text-xs font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                    />
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="text"
                                      value={t.issuedTaka}
                                      onChange={(e) =>
                                        updateTaka(tIdx, {
                                          issuedTaka: e.target.value,
                                        })
                                      }
                                      placeholder="-"
                                      className="w-24 h-7 px-2 text-xs font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                    />
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="number"
                                      min={0}
                                      step="any"
                                      value={t.qty}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          addBlankTaka();
                                        }
                                      }}
                                      onChange={(e) =>
                                        updateTaka(tIdx, {
                                          qty: parseFloat(e.target.value) || 0,
                                        })
                                      }
                                      className="w-20 h-7 px-2 text-xs text-right font-mono font-bold rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                    />
                                  </td>
                                  <td className="py-2 px-2">
                                    <select
                                      value={t.returnType}
                                      onChange={(e) =>
                                        updateTaka(tIdx, {
                                          returnType: e.target.value,
                                        })
                                      }
                                      className="h-7 px-2 text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                    >
                                      <option value="Full">Full</option>
                                      <option value="Tukda">Tukda</option>
                                      <option value="Remnant">Remnant</option>
                                    </select>
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="text"
                                      value={t.basket}
                                      onChange={(e) =>
                                        updateTaka(tIdx, {
                                          basket: e.target.value,
                                        })
                                      }
                                      placeholder="-"
                                      className="w-20 h-7 px-2 text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                    />
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="text"
                                      value={t.rackAddress}
                                      onChange={(e) =>
                                        updateTaka(tIdx, {
                                          rackAddress: e.target.value,
                                        })
                                      }
                                      placeholder="-"
                                      className="w-24 h-7 px-2 text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                    />
                                  </td>
                                  <td className="py-2 px-2.5 text-center">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(t.autoQc)}
                                      onChange={(e) =>
                                        updateTaka(tIdx, {
                                          autoQc: e.target.checked,
                                        })
                                      }
                                      className="h-3.5 w-3.5 rounded accent-[#E8C16D] cursor-pointer"
                                    />
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                        Taka Count: {takaDraft.length}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E7E0D2]/60 dark:border-white/[0.08]">
                        <button
                          type="button"
                          onClick={addBlankTaka}
                          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#0A0E1A] dark:text-[#E8C16D] font-bold hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>Add Taka</span>
                        </button>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setLabelPreviewType("Lot SKU Label");
                              setLabelPreviewOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] font-semibold cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Print</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLabelPreviewType("Lot SKU Label");
                              setLabelPreviewOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#171C28] text-[#0A0E1A] dark:text-white font-semibold hover:border-[#E8C16D] cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Remnant Print</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setTakaModalIdx(null)}
                            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#171C28] text-[#0A0E1A] dark:text-white font-semibold hover:border-rose-300 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Close</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const sumQty = takaDraft.reduce(
                                (s, t) => s + (Number(t.qty) || 0),
                                0
                              );
                              updateReturnMaterialRow(takaModalIdx, {
                                takaDetails: takaDraft,
                                returnQty:
                                  takaDraft.length > 0
                                    ? Number(sumQty.toFixed(2))
                                    : activeMat.returnQty,
                                isReturned: takaDraft.length > 0,
                              });
                              setTakaModalIdx(null);
                            }}
                            className="inline-flex items-center gap-1.5 h-8 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] font-bold shadow-xs cursor-pointer"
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

          {/* Label Print Preview Overlay (Lot SKU Label / Remnant Taka Label) */}
          {labelPreviewOpen &&
            (() => {
              const lotNosText =
                selectedLots.map((l) => l.lotNo).join(",") || "-";
              const skusText =
                selectedLots
                  .map((l) => l.productSku)
                  .filter(Boolean)
                  .join(",") || "-";
              const activeMat =
                takaModalIdx !== null ? returnMaterials[takaModalIdx] : null;
              const takaSummary =
                takaDraft
                  .map((t) => `${t.takaNo} (${t.qty})`)
                  .join(", ") || "-";

              const handlePrintLabel = () => {
                const win = window.open("", "_blank", "width=440,height=340");
                if (!win) {
                  window.print();
                  return;
                }
                const extraRow =
                  labelPreviewType === "Remnant Taka Label" && activeMat
                    ? `<div class="row"><span class="lbl">Material.</span><span class="val">${activeMat.materialName}</span></div>
                       <div class="row"><span class="lbl">Taka.</span><span class="val">${takaSummary}</span></div>`
                    : "";
                win.document.write(`<!doctype html><html><head><title>${labelPreviewType}</title>
                  <style>
                    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #fff; color: #000; }
                    .card { border: 1px solid #e5e7eb; border-radius: 12px; padding: 18px 20px; width: 320px; }
                    .row { display: flex; gap: 16px; margin-bottom: 14px; align-items: baseline; }
                    .row:last-child { margin-bottom: 0; }
                    .lbl { font-size: 11px; color: #555; width: 62px; flex-shrink: 0; }
                    .val { font-size: 13px; font-weight: 700; word-break: break-word; }
                    .val.sm { font-size: 12px; font-weight: 600; }
                  </style></head><body>
                  <div class="card">
                    <div class="row"><span class="lbl">LotNo.</span><span class="val">${lotNosText}</span></div>
                    <div class="row"><span class="lbl">SKU.</span><span class="val sm">${skusText}</span></div>
                    ${extraRow}
                  </div>
                  <script>window.onload = function(){ window.print(); window.close(); };</script>
                  </body></html>`);
                win.document.close();
              };

              return (
                <div
                  className="fixed inset-0 z-[60] bg-[#18191D]/95 flex flex-col items-center justify-center p-4"
                  onClick={() => setLabelPreviewOpen(false)}
                >
                  {/* Top-Right Toolbar */}
                  <div
                    className="fixed top-4 right-5 flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={handlePrintLabel}
                      className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-white text-[#0A0E1A] text-xs font-bold shadow-md hover:bg-slate-100 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintLabel}
                      title="Download / Save PDF"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          `LotNo: ${lotNosText} | SKU: ${skusText}`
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
                      onClick={() => setLabelPreviewOpen(false)}
                      title="Close"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Center Label Selector + White Sticker Card */}
                  <div
                    className="flex flex-col items-center gap-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      value={labelPreviewType}
                      onChange={(e) =>
                        setLabelPreviewType(
                          e.target.value as
                            | "Lot SKU Label"
                            | "Remnant Taka Label"
                        )
                      }
                      className="h-8 px-3.5 rounded-full border border-white/15 bg-[#23252C] text-white text-xs font-semibold outline-none cursor-pointer"
                    >
                      <option value="Lot SKU Label">Lot SKU Label</option>
                      <option value="Remnant Taka Label">
                        Remnant Taka Label
                      </option>
                    </select>

                    <div className="w-[320px] sm:w-[340px] min-h-[170px] rounded-2xl bg-white text-[#0A0E1A] p-6 shadow-2xl flex flex-col justify-center gap-5">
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
                      {labelPreviewType === "Remnant Taka Label" &&
                        activeMat && (
                          <>
                            <div className="flex items-baseline gap-4">
                              <span className="text-[11px] text-slate-500 w-14 shrink-0">
                                Material.
                              </span>
                              <span className="text-xs font-bold break-all">
                                {activeMat.materialName}
                              </span>
                            </div>
                            <div className="flex items-baseline gap-4">
                              <span className="text-[11px] text-slate-500 w-14 shrink-0">
                                Taka.
                              </span>
                              <span className="text-xs font-mono break-all">
                                {takaSummary}
                              </span>
                            </div>
                          </>
                        )}
                    </div>
                  </div>
                </div>
              );
            })()}
        </div>
      </div>
    </DashboardLayout>
  );
}
