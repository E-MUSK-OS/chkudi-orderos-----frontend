"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronsUpDown,
  Loader2,
  Package,
  Plus,
  PlusCircle,
  Search,
  Trash2,
  TrendingUp,
  User,
} from "lucide-react";
import { toast } from "sonner";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import { API_BASE_URL } from "@/lib/config";
import {
  CreateMetaResponse,
  LotBundleDataResponse,
  StitchingWorkerRemunerationRecord,
  stitchingWorkerRemunerationService,
} from "./services/stitchingWorkerRemuneration.service";

interface AllocationRow {
  workerName: string;
  qty: number;
}

interface Props {
  editingRecord?: StitchingWorkerRemunerationRecord | null;
  onBack: () => void;
  onSaved: () => void;
}

function resolveImageUrl(url?: string | null): string | null {
  const raw = String(url || "").trim();
  if (!raw) return null;
  if (
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("data:") ||
    raw.startsWith("blob:")
  ) {
    return raw;
  }
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "").replace(/\/$/, "");
  return `${origin}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

function fmtMoney(n?: number | null): string {
  const v = Number(n || 0);
  return `₹ ${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function CreateStitchingWorkerRemunerationView({
  editingRecord,
  onBack,
  onSaved,
}: Props) {
  const isEdit = Boolean(editingRecord?.id);
  const [metaLoading, setMetaLoading] = useState(true);
  const [bundleLoading, setBundleLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [meta, setMeta] = useState<CreateMetaResponse>({
    nextRemunerationNo: "",
    preparedBy: "",
    lots: [],
    workers: [],
    checkedByUsers: [],
  });

  const [wrNo, setWrNo] = useState("");
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rateMode, setRateMode] = useState<"Part Rate" | "Full Rate">("Part Rate");
  const [selectedLotNo, setSelectedLotNo] = useState("");

  // Lot Searchable Dropdown
  const [lotOpen, setLotOpen] = useState(false);
  const [lotSearch, setLotSearch] = useState("");
  const lotRef = useRef<HTMLDivElement>(null);

  // Active Worker Dropdown ("bundleNo::processName::rowIdx")
  const [activeWorkerKey, setActiveWorkerKey] = useState<string | null>(null);
  const [workerSearch, setWorkerSearch] = useState("");

  // Loaded Lot Data
  const [lotMeta, setLotMeta] = useState<LotBundleDataResponse["lotMeta"]>(null);
  const [bundles, setBundles] = useState<{ bundleNo: string; qty: number }[]>([]);
  const [processes, setProcesses] = useState<{ processName: string; rate: number }[]>([]);
  const [pastQtyMap, setPastQtyMap] = useState<Record<string, Record<string, number>>>({});
  const [allocations, setAllocations] = useState<
    Record<string, Record<string, AllocationRow[]>>
  >({});

  const [applyAllBundles, setApplyAllBundles] = useState<Record<string, boolean>>({});
  const [applyAllProcesses, setApplyAllProcesses] = useState<Record<string, boolean>>({});
  const [preparedBy, setPreparedBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (lotRef.current && !lotRef.current.contains(e.target as Node)) {
        setLotOpen(false);
      }
      const target = e.target as HTMLElement | null;
      if (target && !target.closest("[data-worker-dropdown]")) {
        setActiveWorkerKey(null);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setMetaLoading(true);
      try {
        const res = await stitchingWorkerRemunerationService.getCreateMeta();
        if (cancelled) return;
        setMeta(res);
        if (editingRecord) {
          setWrNo(editingRecord.remunerationNo);
          setEntryDate(
            editingRecord.entryDate
              ? String(editingRecord.entryDate).slice(0, 10)
              : new Date().toISOString().slice(0, 10)
          );
          setRateMode(editingRecord.rateMode === "Full Rate" ? "Full Rate" : "Part Rate");
          setPreparedBy(editingRecord.preparedBy || res.preparedBy || "");
          setCheckedBy(editingRecord.checkedBy || "");
          if (editingRecord.lotNo) {
            setSelectedLotNo(editingRecord.lotNo);
            await loadLotData(
              editingRecord.lotNo,
              editingRecord.rateMode === "Full Rate" ? "Full Rate" : "Part Rate",
              editingRecord.matrixData || null,
              editingRecord.id
            );
          }
        } else {
          setWrNo(res.nextRemunerationNo);
          setPreparedBy(res.preparedBy || "");
        }
      } catch (err: any) {
        if (!cancelled) toast.error(err?.message || "Failed to load form metadata");
      } finally {
        if (!cancelled) setMetaLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingRecord]);

  const buildInitialAllocations = (
    bList: { bundleNo: string; qty: number }[],
    pList: { processName: string; rate: number }[],
    pMap: Record<string, Record<string, number>>
  ) => {
    const init: Record<string, Record<string, AllocationRow[]>> = {};
    for (const b of bList) {
      init[b.bundleNo] = {};
      for (const p of pList) {
        const past = Number(pMap?.[p.processName]?.[b.bundleNo] || 0);
        const rem = Math.max(0, Number(b.qty || 0) - past);
        init[b.bundleNo][p.processName] = [{ workerName: "", qty: rem }];
      }
    }
    return init;
  };

  const loadLotData = async (
    lotNo: string,
    modeOverride?: "Part Rate" | "Full Rate",
    savedMatrix?: StitchingWorkerRemunerationRecord["matrixData"],
    excludeId?: string
  ) => {
    if (!lotNo) {
      setLotMeta(null);
      setBundles([]);
      setProcesses([]);
      setPastQtyMap({});
      setAllocations({});
      return;
    }
    setBundleLoading(true);
    try {
      const data = await stitchingWorkerRemunerationService.getLotBundleData(lotNo, excludeId);
      const effectiveMode = modeOverride ?? rateMode;
      const bList = savedMatrix?.bundles?.length ? savedMatrix.bundles : data.bundles;
      const pList =
        savedMatrix?.processes?.length
          ? savedMatrix.processes
          : effectiveMode === "Full Rate"
          ? [{ processName: "FULL RATE", rate: 0 }]
          : data.processes;

      setLotMeta(data.lotMeta);
      setBundles(bList);
      setProcesses(pList);
      setPastQtyMap(data.pastQtyMap || {});

      if (savedMatrix?.allocations) {
        setAllocations(savedMatrix.allocations);
      } else {
        setAllocations(buildInitialAllocations(bList, pList, data.pastQtyMap || {}));
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load lot bundle data");
    } finally {
      setBundleLoading(false);
    }
  };

  const handleSelectLot = (lotNo: string) => {
    setSelectedLotNo(lotNo);
    setLotOpen(false);
    setLotSearch("");
    setApplyAllBundles({});
    setApplyAllProcesses({});
    loadLotData(lotNo, rateMode, null, editingRecord?.id);
  };

  const handleRateModeChange = (nextMode: "Part Rate" | "Full Rate") => {
    setRateMode(nextMode);
    if (selectedLotNo) {
      loadLotData(selectedLotNo, nextMode, null, editingRecord?.id);
    }
  };

  const updateProcessRate = (procIdx: number, rate: number) => {
    setProcesses((prev) => prev.map((p, i) => (i === procIdx ? { ...p, rate } : p)));
  };

  const updateWorkerRow = (
    bundleNo: string,
    processName: string,
    rowIdx: number,
    patch: Partial<AllocationRow>
  ) => {
    setAllocations((prev) => {
      const bMap = { ...(prev[bundleNo] || {}) };
      const rows = [...(bMap[processName] || [])];
      rows[rowIdx] = { ...rows[rowIdx], ...patch };
      bMap[processName] = rows;
      return { ...prev, [bundleNo]: bMap };
    });
  };

  const addWorkerSplit = (bundleNo: string, processName: string) => {
    setAllocations((prev) => {
      const bMap = { ...(prev[bundleNo] || {}) };
      const rows = [...(bMap[processName] || [])];
      rows.push({ workerName: "", qty: 0 });
      bMap[processName] = rows;
      return { ...prev, [bundleNo]: bMap };
    });
  };

  const removeWorkerSplit = (bundleNo: string, processName: string, rowIdx: number) => {
    setAllocations((prev) => {
      const bMap = { ...(prev[bundleNo] || {}) };
      const rows = [...(bMap[processName] || [])];
      if (rows.length <= 1) {
        rows[0] = { ...rows[0], workerName: "" };
      } else {
        rows.splice(rowIdx, 1);
      }
      bMap[processName] = rows;
      return { ...prev, [bundleNo]: bMap };
    });
  };

  const handleApplyToAllBundles = (processName: string, checked: boolean) => {
    setApplyAllBundles((prev) => ({ ...prev, [processName]: checked }));
    if (!checked || bundles.length === 0) return;
    const firstBundle = bundles[0].bundleNo;
    const firstWorker = allocations[firstBundle]?.[processName]?.[0]?.workerName || "";
    if (!firstWorker) {
      toast.info("Select a worker in the first bundle first.");
      return;
    }
    setAllocations((prev) => {
      const next = { ...prev };
      for (const b of bundles) {
        const bMap = { ...(next[b.bundleNo] || {}) };
        const rows = [...(bMap[processName] || [{ workerName: "", qty: b.qty }])];
        rows[0] = { ...rows[0], workerName: firstWorker };
        bMap[processName] = rows;
        next[b.bundleNo] = bMap;
      }
      return next;
    });
  };

  const handleApplyToAllProcesses = (bundleNo: string, checked: boolean) => {
    setApplyAllProcesses((prev) => ({ ...prev, [bundleNo]: checked }));
    if (!checked || processes.length === 0) return;
    const firstProc = processes[0].processName;
    const firstWorker = allocations[bundleNo]?.[firstProc]?.[0]?.workerName || "";
    if (!firstWorker) {
      toast.info("Select a worker in the first process first.");
      return;
    }
    setAllocations((prev) => {
      const bMap = { ...(prev[bundleNo] || {}) };
      for (const p of processes) {
        const rows = [...(bMap[p.processName] || [{ workerName: "", qty: 0 }])];
        rows[0] = { ...rows[0], workerName: firstWorker };
        bMap[p.processName] = rows;
      }
      return { ...prev, [bundleNo]: bMap };
    });
  };

  const processTotals = useMemo(() => {
    const map: Record<string, { qty: number; amt: number }> = {};
    let grandAmt = 0;
    for (const p of processes) {
      let qty = 0;
      for (const b of bundles) {
        const rows = allocations[b.bundleNo]?.[p.processName] || [];
        for (const r of rows) {
          if (r.workerName) qty += Number(r.qty || 0);
        }
      }
      const amt = Number((qty * Number(p.rate || 0)).toFixed(2));
      map[p.processName] = { qty, amt };
      grandAmt += amt;
    }
    return { byProcess: map, grandAmt: Number(grandAmt.toFixed(2)) };
  }, [processes, bundles, allocations]);

  const handleSave = async () => {
    if (!selectedLotNo) {
      toast.error("Please select a Lot No.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        remunerationNo: wrNo.trim() || undefined,
        entryDate,
        rateMode,
        lotNo: selectedLotNo,
        productSku: lotMeta?.productSku || "",
        preparedBy,
        checkedBy,
        matrixData: {
          processes,
          bundles,
          allocations,
        },
      };
      if (editingRecord?.id) {
        await stitchingWorkerRemunerationService.update(editingRecord.id, payload);
        toast.success("Remuneration updated successfully.");
      } else {
        await stitchingWorkerRemunerationService.create(payload);
        toast.success("Remuneration saved successfully.");
      }
      onSaved();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save remuneration");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingRecord?.id) return;
    setDeleting(true);
    try {
      await stitchingWorkerRemunerationService.remove(editingRecord.id);
      toast.success(`Deleted ${editingRecord.remunerationNo}.`);
      setConfirmDeleteOpen(false);
      onSaved();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete remuneration");
    } finally {
      setDeleting(false);
    }
  };

  const filteredLots = useMemo(() => {
    const q = lotSearch.trim().toLowerCase();
    if (!q) return meta.lots;
    return meta.lots.filter(
      (l) =>
        l.lotNo.toLowerCase().includes(q) ||
        l.productSku.toLowerCase().includes(q)
    );
  }, [meta.lots, lotSearch]);

  const imgSrc = resolveImageUrl(lotMeta?.imageUrl);

  return (
    <div className="space-y-4">
      {/* Top Header Bar */}
      <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0A0E1A] dark:text-white">
            Remuneration [ Stitching ]
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] text-xs font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:border-[#E8C16D] dark:hover:bg-[#262014] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to List</span>
          </button>
          <div className="h-9 px-3.5 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] flex items-center text-xs font-bold text-[#B88728] dark:text-[#E8C16D]">
            {wrNo || "WR/..."}
          </div>
          <DatePicker
            value={entryDate}
            onChange={(_, str) => setEntryDate(str || "")}
            placeholder="Select Date"
            className="w-40"
            buttonClassName="!h-9 rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-xs font-bold"
          />
        </div>
      </section>

      {/* Main Card Container */}
      <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm space-y-4">
        {/* Selection & Lot Meta Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {!isEdit && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Rate Mode
                </span>
                <ThemeSelectDropdown
                  value={rateMode}
                  onChange={(v) =>
                    handleRateModeChange(v === "Full Rate" ? "Full Rate" : "Part Rate")
                  }
                  options={[
                    { value: "Part Rate", label: "Part Rate" },
                    { value: "Full Rate", label: "Full Rate" },
                  ]}
                  usePortal
                  buttonClassName="w-36 justify-between !h-9 !min-h-0 !py-0 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11]"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Lot No
              </span>
              {isEdit ? (
                <div className="h-9 min-w-[140px] px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] flex items-center text-xs font-bold text-[#0A0E1A] dark:text-white">
                  {selectedLotNo || "—"}
                </div>
              ) : (
                <ThemeSelectDropdown
                  value={selectedLotNo}
                  onChange={handleSelectLot}
                  options={meta.lots.map((l) => ({ value: l.lotNo, label: l.lotNo }))}
                  placeholder="Select"
                  searchable
                  searchPlaceholder="Search Lot No..."
                  usePortal
                  disabled={metaLoading}
                  buttonClassName="w-40 justify-between !h-9 !min-h-0 !py-0 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11]"
                />
              )}
            </div>
          </div>

          {/* Lot Meta Summary Pill */}
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] px-3 py-1.5 flex flex-wrap items-center gap-3 text-[11px]">
            <div className="w-9 h-9 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#141A29] flex items-center justify-center overflow-hidden shrink-0">
              {imgSrc ? (
                <img src={imgSrc} alt={lotMeta?.lotNo || ""} className="w-full h-full object-cover" />
              ) : (
                <Package className="w-4 h-4 text-slate-400" />
              )}
            </div>
            {lotMeta?.lotNo && (
              <div className="pr-3 border-r border-[#E7E0D2] dark:border-white/[0.08]">
                <div className="text-[10px] text-slate-400 uppercase">LOT NO.</div>
                <div className="font-extrabold text-[#0A0E1A] dark:text-white">
                  {lotMeta.lotNo}
                </div>
              </div>
            )}
            <div className="pr-3 border-r border-[#E7E0D2] dark:border-white/[0.08]">
              <div className="text-[10px] text-slate-400">SKU</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">
                {lotMeta?.productSku || "—"}
              </div>
            </div>
            <div className="pr-3 border-r border-[#E7E0D2] dark:border-white/[0.08]">
              <div className="text-[10px] text-slate-400">Category</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">
                {lotMeta?.category || "—"}
              </div>
            </div>
            <div className="pr-3 border-r border-[#E7E0D2] dark:border-white/[0.08]">
              <div className="text-[10px] text-slate-400">Ref. Party</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">
                {lotMeta?.partyName || "—"}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Brand</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">
                {lotMeta?.brand || "—"}
              </div>
            </div>
          </div>
        </div>

        {/* Bundle × Process Matrix */}
        {!selectedLotNo ? (
          <div className="rounded-2xl border border-dashed border-[#E7E0D2] dark:border-white/[0.1] py-20 text-center text-xs text-slate-400">
            Select a Lot No to load bundle data.
          </div>
        ) : bundleLoading ? (
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] py-20 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading bundle data...</span>
          </div>
        ) : bundles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E7E0D2] dark:border-white/[0.1] py-16 text-center text-xs text-slate-400">
            No bundles found for {selectedLotNo}.
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                  <th className="sticky left-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-r border-[#F5E6BE] dark:border-white/[0.08] p-3 text-left min-w-[165px] align-top">
                    <div className="text-sm font-extrabold text-[#6A4D1D] dark:text-[#E8C16D] uppercase">
                      BUNDLE DETAILS
                    </div>
                    <div className="flex items-center justify-between text-sm text-slate-400 mt-3">
                      <span>BUNDLE NO.</span>
                      <span>QTY</span>
                    </div>
                  </th>

                  {processes.map((proc, pIdx) => (
                    <th
                      key={proc.processName}
                      className="border-r border-[#F5E6BE] dark:border-white/[0.08] p-3 min-w-[340px] align-top font-normal"
                    >
                      <div className="flex items-center justify-center gap-2 mb-2.5">
                        <span className="inline-flex items-center gap-1 text-sm font-extrabold text-[#0A0E1A] dark:text-[#E8C16D]">
                          <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
                          <span>{proc.processName}</span>
                        </span>
                        <div className="inline-flex items-center h-7 px-2 rounded-lg border border-[#F5E6BE] dark:border-white/[0.12] bg-white dark:bg-[#080B11] gap-1">
                          <span className="text-slate-400">₹</span>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={proc.rate}
                            onChange={(e) =>
                              updateProcessRate(pIdx, Number(e.target.value || 0))
                            }
                            className="w-12 bg-transparent text-center text-sm font-bold outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-12 gap-2 text-sm font-bold text-slate-400 uppercase px-1">
                        <div className="col-span-2">PAST QTY</div>
                        <div className="col-span-7 text-center">WORKER</div>
                        <div className="col-span-3 text-right pr-8">QTY</div>
                      </div>

                      <label className="mt-2 flex items-center justify-center gap-1.5 text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(applyAllBundles[proc.processName])}
                          onChange={(e) =>
                            handleApplyToAllBundles(proc.processName, e.target.checked)
                          }
                          className="w-3.5 h-3.5 rounded accent-[#E8C16D]"
                        />
                        <span>APPLY TO ALL BUNDLES</span>
                      </label>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                {bundles.map((b) => (
                  <tr key={b.bundleNo} className="align-top">
                    <td className="sticky left-0 z-10 bg-white dark:bg-[#0F1626] border-r border-[#E7E0D2] dark:border-white/[0.08] p-3">
                      <div className="flex items-center justify-between font-bold text-[#0A0E1A] dark:text-white py-1.5">
                        <span>{b.bundleNo}</span>
                        <span className="text-slate-600 dark:text-slate-300">{b.qty} pcs</span>
                      </div>
                    </td>

                    {processes.map((proc, pIdx) => {
                      const rows = allocations[b.bundleNo]?.[proc.processName] || [
                        { workerName: "", qty: b.qty },
                      ];
                      const pastQty = Number(pastQtyMap?.[proc.processName]?.[b.bundleNo] || 0);
                      const remaining = Math.max(0, Number(b.qty || 0) - pastQty);
                      const assigned = rows.reduce(
                        (s, r) => s + (r.workerName ? Number(r.qty || 0) : 0),
                        0
                      );
                      const isDone = remaining > 0 ? assigned >= remaining : assigned > 0;

                      return (
                        <td
                          key={proc.processName}
                          className="border-r border-[#E7E0D2] dark:border-white/[0.08] p-2.5 space-y-2"
                        >
                          {rows.map((row, rIdx) => {
                            const ddKey = `${b.bundleNo}::${proc.processName}::${rIdx}`;
                            const isOpen = activeWorkerKey === ddKey;
                            return (
                              <div
                                key={rIdx}
                                className="flex items-center gap-1.5"
                              >
                                <div className="w-9 h-8 rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] flex items-center justify-center font-mono text-[11px] text-slate-500 shrink-0">
                                  {rIdx === 0 ? pastQty : "—"}
                                </div>

                                {/* Searchable Worker Select */}
                                <div className="relative flex-1 min-w-[140px]" data-worker-dropdown>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveWorkerKey(isOpen ? null : ddKey);
                                      setWorkerSearch("");
                                    }}
                                    className="h-8 w-full px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] flex items-center justify-between gap-1.5 text-xs cursor-pointer"
                                  >
                                    <span className="flex items-center gap-1.5 truncate">
                                      <User className="w-3 h-3 text-slate-400 shrink-0" />
                                      <span
                                        className={
                                          row.workerName
                                            ? "font-semibold text-[#0A0E1A] dark:text-white truncate"
                                            : "text-slate-400 truncate"
                                        }
                                      >
                                        {row.workerName || "Worker"}
                                      </span>
                                    </span>
                                    <ChevronsUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                                  </button>

                                  {isOpen && (
                                    <div className="absolute left-0 right-0 mt-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-40 space-y-1">
                                      <input
                                        type="text"
                                        value={workerSearch}
                                        onChange={(e) => setWorkerSearch(e.target.value)}
                                        placeholder="Search worker..."
                                        autoFocus
                                        className="h-7 w-full px-2 text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] outline-none"
                                      />
                                      <div className="max-h-40 overflow-y-auto space-y-0.5">
                                        {meta.workers
                                          .filter((w) =>
                                            w.name
                                              .toLowerCase()
                                              .includes(workerSearch.trim().toLowerCase())
                                          )
                                          .map((w) => (
                                            <button
                                              key={w.name}
                                              type="button"
                                              onClick={() => {
                                                updateWorkerRow(
                                                  b.bundleNo,
                                                  proc.processName,
                                                  rIdx,
                                                  { workerName: w.name }
                                                );
                                                setActiveWorkerKey(null);
                                              }}
                                              className="w-full text-left px-2 py-1 rounded-lg text-xs hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer flex items-center justify-between"
                                            >
                                              <span className="truncate">{w.name}</span>
                                              {row.workerName === w.name && (
                                                <Check className="w-3 h-3 text-[#B88728] dark:text-[#E8C16D]" />
                                              )}
                                            </button>
                                          ))}
                                      </div>
                                    </div>
                                  )}
                                </div>

                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={row.qty}
                                  onChange={(e) =>
                                    updateWorkerRow(b.bundleNo, proc.processName, rIdx, {
                                      qty: Number(e.target.value || 0),
                                    })
                                  }
                                  className="h-8 w-14 px-2 text-center font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] shrink-0"
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    removeWorkerSplit(b.bundleNo, proc.processName, rIdx)
                                  }
                                  title="Clear / Remove"
                                  className="p-1 text-rose-500 hover:bg-rose-500/10 rounded cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => addWorkerSplit(b.bundleNo, proc.processName)}
                                  title="Add Worker Split"
                                  className="p-1 text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer shrink-0"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}

                          <div className="flex items-center justify-between pt-0.5">
                            {pIdx === 0 ? (
                              <label className="inline-flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(applyAllProcesses[b.bundleNo])}
                                  onChange={(e) =>
                                    handleApplyToAllProcesses(b.bundleNo, e.target.checked)
                                  }
                                  className="w-3 h-3 rounded accent-[#E8C16D]"
                                />
                                <span>Apply to all processes</span>
                              </label>
                            ) : (
                              <span />
                            )}
                            <span
                              className={`text-[10px] font-bold ${
                                isDone ? "text-emerald-500" : "text-amber-500"
                              }`}
                            >
                              {isDone ? "✓ Fully assigned" : "pending"}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>

              <tfoot>
                <tr className="bg-[#FEFAEE]/60 dark:bg-[#0B101C] border-t border-[#E7E0D2] dark:border-white/[0.08]">
                  <td className="sticky left-0 z-10 bg-[#FEFAEE]/90 dark:bg-[#0B101C] border-r border-[#E7E0D2] dark:border-white/[0.08] p-3">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">
                      PROCESS TOTAL
                    </div>
                    <div className="text-xs font-extrabold text-[#0A0E1A] dark:text-white mt-0.5">
                      Total Amt: {fmtMoney(processTotals.grandAmt)}
                    </div>
                  </td>
                  {processes.map((proc) => {
                    const tot = processTotals.byProcess[proc.processName] || { qty: 0, amt: 0 };
                    return (
                      <td
                        key={proc.processName}
                        className="border-r border-[#E7E0D2] dark:border-white/[0.08] p-3 text-center"
                      >
                        <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          Total Qty: <span className="text-[#0A0E1A] dark:text-white">{tot.qty} pcs</span>
                        </div>
                        <div className="text-xs font-extrabold text-[#0A0E1A] dark:text-white mt-0.5">
                          Total Amt: {fmtMoney(tot.amt)}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Bottom Sticky Footer */}
      <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Prepared By
            </span>
            <input
              type="text"
              value={preparedBy}
              onChange={(e) => setPreparedBy(e.target.value)}
              placeholder="prepared by"
              className="h-9 w-36 px-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Checked By
            </span>
            <ThemeSelectDropdown
              value={checkedBy}
              onChange={setCheckedBy}
              options={[
                { value: "", label: "Select ..." },
                ...meta.checkedByUsers.map((u) => ({ value: u, label: u })),
              ]}
              placeholder="Select ..."
              searchable
              usePortal
              dropDirection="up"
              buttonClassName="w-44 justify-between !h-9 !min-h-0 !py-0 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {isEdit && (
            <button
              type="button"
              disabled={deleting || saving}
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer shadow-sm"
            >
              {deleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>Delete</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving || deleting}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-extrabold hover:bg-[#dfb355] disabled:opacity-50 cursor-pointer shadow-sm"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <PlusCircle className="w-4 h-4" />
            )}
            <span>{isEdit ? "Update" : "Save"}</span>
          </button>
        </div>
      </section>

      <DeleteConfirmModal
        open={confirmDeleteOpen}
        title="Delete Worker Remuneration"
        itemLabel={editingRecord?.remunerationNo}
        loading={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
