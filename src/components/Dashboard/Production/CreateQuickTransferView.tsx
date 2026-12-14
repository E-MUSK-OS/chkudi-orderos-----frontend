"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronRight,
  Save,
  ScanLine,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  quickTransferService,
  type QuickTransferItem,
  type QuickTransferLotOption,
  type QuickTransferPartyOption,
  type QuickTransferUserOption,
} from "./services/quickTransfer.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const PROCESS_OPTIONS = [
  { value: "Finishing", label: "Finishing" },
  { value: "Button Attach", label: "Button Attach" },
  { value: "Button Hole", label: "Button Hole" },
  { value: "Kaj Button", label: "Kaj Button" },
  { value: "Ironing", label: "Ironing" },
  { value: "Checking", label: "Checking" },
  { value: "Packing", label: "Packing" },
  { value: "Other", label: "Other" },
];

export default function CreateQuickTransferView() {
  const router = useRouter();
  const scanInputRef = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);

  const [lots, setLots] = useState<QuickTransferLotOption[]>([]);
  const [parties, setParties] = useState<QuickTransferPartyOption[]>([]);
  const [users, setUsers] = useState<QuickTransferUserOption[]>([]);
  const [nextTransferNo, setNextTransferNo] = useState("");

  // Transfer Setup state
  const [mode, setMode] = useState<"Return + Issue" | "Return Only">("Return + Issue");
  const [selectedLotNo, setSelectedLotNo] = useState("");
  const [stage, setStage] = useState<"Pre-Finishing" | "Finishing">("Finishing");
  const [processName, setProcessName] = useState("Finishing");
  const [worksiteType, setWorksiteType] = useState<"In House" | "Out Side">("In House");
  const [partyId, setPartyId] = useState("");

  // Scanning state
  const [scanValue, setScanValue] = useState("");
  const [items, setItems] = useState<QuickTransferItem[]>([]);

  // Footer state
  const [preparedBy, setPreparedBy] = useState("");
  const [issuedBy, setIssuedBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");

  const loadData = useCallback(async () => {
    try {
      const data = await quickTransferService.getAll();
      setLots(Array.isArray(data.lots) ? data.lots : []);
      setParties(Array.isArray(data.parties) ? data.parties : []);
      setUsers(Array.isArray(data.users) ? data.users : []);
      setPreparedBy(data.preparedBy || "");
      setNextTransferNo(data.nextTransferNo || "");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load setup options.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load options on mount.
    void loadData();
    const frame = window.requestAnimationFrame(() => setSetupOpen(true));
    return () => window.cancelAnimationFrame(frame);
  }, [loadData]);

  const selectedLot = useMemo(
    () => lots.find((l) => l.lotNo === selectedLotNo) || null,
    [lots, selectedLotNo]
  );

  const selectedParty = useMemo(
    () => parties.find((p) => p.id === partyId) || null,
    [parties, partyId]
  );

  const isSetupReady = Boolean(selectedLotNo && stage && processName && (mode === "Return Only" || partyId));

  const lotOptions = useMemo(
    () => [
      { value: "", label: "Select running lot" },
      ...lots.map((l) => ({
        value: l.lotNo,
        label: `${l.lotNo}${l.productSku ? ` — ${l.productSku}` : ""}`,
      })),
    ],
    [lots]
  );

  const partyOptions = useMemo(
    () => [
      { value: "", label: "Select master" },
      ...parties.map((p) => ({ value: p.id, label: p.partyName })),
    ],
    [parties]
  );

  const userOptions = useMemo(
    () => [
      { value: "", label: "Select ..." },
      ...users.map((u) => ({ value: u.name, label: u.name })),
    ],
    [users]
  );

  const totalPieces = useMemo(
    () => items.reduce((sum, it) => sum + Number(it.pieces || 0), 0),
    [items]
  );

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = scanValue.trim();
    if (!code) return;
    if (!isSetupReady) {
      setSetupOpen(true);
      toast.error("Complete Transfer Setup first.");
      return;
    }

    const newItem: QuickTransferItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      barcode: code,
      lotNo: selectedLotNo,
      productSku: selectedLot?.productSku || code,
      size: "-",
      pieces: 1,
    };
    setItems((prev) => [newItem, ...prev]);
    setScanValue("");
    toast.success(`Scanned ${code}`);
  };

  const updateItemPieces = (id: string, val: string) => {
    const qty = Math.max(0, Number(val) || 0);
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, pieces: qty } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleApplySetup = () => {
    if (!selectedLotNo) {
      toast.error("Please select a running lot.");
      return;
    }
    if (mode === "Return + Issue" && !partyId) {
      toast.error("Please select a Receiving Master.");
      return;
    }
    setSetupOpen(false);
    setTimeout(() => scanInputRef.current?.focus(), 180);
  };

  const handleSave = async () => {
    if (!isSetupReady) {
      setSetupOpen(true);
      toast.error("Complete Transfer Setup before saving.");
      return;
    }
    if (!items.length || totalPieces <= 0) {
      toast.error("Scan at least one barcode before saving.");
      return;
    }
    setSaving(true);
    try {
      const saved = await quickTransferService.create({
        transferNo: nextTransferNo || undefined,
        mode,
        lotNo: selectedLotNo,
        productSku: selectedLot?.productSku || "",
        stage,
        processName,
        worksiteType,
        partyId: partyId || null,
        partyName: selectedParty?.partyName || selectedLot?.partyName || "",
        pieces: totalPieces,
        items,
        preparedBy,
        issuedBy,
        checkedBy,
      });
      toast.success(`Saved ${saved.transferNo}`);
      router.push("/dashboard/production/in-house/quick-transfer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save Quick Transfer.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Quick Transfer">
      <div className="space-y-3.5 font-sans min-w-0 w-full">
        {/* Top Bar */}
        <section className={`${panel} px-4 py-3 sm:px-5 sm:py-3.5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-[#0A0E1A] dark:text-white">
              Quick Transfer
            </h1>

            <form onSubmit={handleScanSubmit} className="w-full sm:w-auto">
              <div className="flex h-9 w-full sm:w-64 items-center gap-2 rounded-full border border-[#E7E0D2] bg-white px-3.5 focus-within:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11]">
                <ScanLine className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <input
                  ref={scanInputRef}
                  value={scanValue}
                  onChange={(e) => setScanValue(e.target.value)}
                  placeholder="Scan barcode"
                  className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400 text-[#0A0E1A] dark:text-white"
                />
              </div>
            </form>

            {/* Right Actions: Back to List + Setup Summary Chip */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/quick-transfer")}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs sm:text-sm font-bold text-[#B88728] transition-all hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span>Back to List</span>
              </button>

              <button
                type="button"
                onClick={() => setSetupOpen(true)}
                className="inline-flex items-center gap-2.5 rounded-2xl border border-[#E8C16D]/45 bg-[#FFF9EC]/75 px-3 py-1.5 text-left hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:hover:bg-[#262014] cursor-pointer"
              >
                <span className="grid h-7 w-7 place-items-center rounded-lg border border-[#E7E0D2] bg-white text-slate-500 dark:border-white/[0.1] dark:bg-[#080B11]">
                  <User className="h-3.5 w-3.5" />
                </span>
                <span className="hidden sm:block leading-tight">
                  <span className="block text-[9px] text-slate-500">Mode</span>
                  <span className="block text-[10px] font-bold text-[#0A0E1A] dark:text-white">
                    {selectedLotNo ? mode : "—"}
                  </span>
                </span>
                <span className="hidden sm:block leading-tight">
                  <span className="block text-[9px] text-slate-500">Target</span>
                  <span className="block text-[10px] font-bold text-[#0A0E1A] dark:text-white">
                    {selectedLotNo || "—"}
                  </span>
                </span>
                <span className="leading-tight">
                  <span className="block text-[9px] text-slate-500">Process</span>
                  <span className="block text-[10px] font-bold text-[#B88728] dark:text-[#E8C16D]">
                    {selectedLotNo ? processName : "—"}
                  </span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
            </div>
          </div>
        </section>

        {/* Main Workspace + Slide-over Transfer Setup Drawer */}
        <div className="relative min-h-[calc(100dvh-260px)] overflow-x-clip">
          <section className={`${panel} min-h-[calc(100dvh-260px)] flex flex-col overflow-hidden`}>
            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
                <div className="grid h-16 w-16 place-items-center rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11]">
                  <ScanLine className="h-8 w-8" />
                </div>
                <div>
                  <p className="text-base font-bold text-[#0A0E1A] dark:text-slate-200">
                    {isSetupReady ? "Ready to scan barcodes" : "Setup required"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {isSetupReady
                      ? `Lot ${selectedLotNo} · ${stage} · ${processName}`
                      : "Select mode, stage and process to begin"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 flex-1 flex flex-col">
                <div className="overflow-x-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                        <th className="w-12 px-3 py-2.5 text-center">No.</th>
                        <th className="px-3 py-2.5">Barcode</th>
                        <th className="px-3 py-2.5">Lot No.</th>
                        <th className="px-3 py-2.5">Product SKU</th>
                        <th className="w-32 px-3 py-2.5 text-right">Pieces</th>
                        <th className="w-12 px-2 py-2.5 text-center" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {items.map((it, idx) => (
                        <tr key={it.id}>
                          <td className="px-3 py-2 text-center font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2 font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {it.barcode}
                          </td>
                          <td className="px-3 py-2 font-semibold">{it.lotNo}</td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                            {it.productSku}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min={1}
                              value={it.pieces}
                              onChange={(e) => updateItemPieces(it.id, e.target.value)}
                              className="h-8 w-20 rounded-full border border-[#E7E0D2] bg-white px-2.5 text-right font-mono text-xs font-semibold outline-none focus:border-[#E8C16D] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-white"
                            />
                          </td>
                          <td className="px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeItem(it.id)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-[#E7E0D2] bg-[#FEFAEE]/70 text-xs font-bold dark:border-white/[0.08] dark:bg-[#080B11]">
                        <td colSpan={4} className="px-3 py-2.5">
                          Total Scans: {items.length}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {totalPieces} PCS
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </section>

          {/* Backdrop */}
          <div
            className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/25 backdrop-blur-xs transition-opacity duration-300 ${
              setupOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
            onMouseDown={() => setSetupOpen(false)}
          />

          {/* Slide-over Transfer Setup Drawer */}
          <aside
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-[480px] rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-in-out dark:border-white/[0.08] dark:bg-[#0F131C] ${
              setupOpen ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"
            }`}
          >
            <div className="flex items-start justify-between border-b border-[#E7E0D2] px-5 py-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-base font-black text-[#0A0E1A] dark:text-white">
                  Transfer Setup
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Pick lot, destination &amp; party to start scanning
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSetupOpen(false)}
                className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {/* Operation */}
              <div className="space-y-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Operation</span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: "Return + Issue", sub: "Return from source, issue to next party" },
                      { key: "Return Only", sub: "Return only — no forward issue" },
                    ] as const
                  ).map((op) => {
                    const active = mode === op.key;
                    return (
                      <button
                        key={op.key}
                        type="button"
                        onClick={() => setMode(op.key)}
                        className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                          active
                            ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E]"
                            : "border-[#E7E0D2] bg-white hover:border-[#E8C16D]/50 dark:border-white/[0.1] dark:bg-[#080B11]"
                        }`}
                      >
                        <div className="font-bold text-[#0A0E1A] dark:text-white">{op.key}</div>
                        <div className="mt-0.5 text-[10px] leading-tight text-slate-500">
                          {op.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lot */}
              <div className="space-y-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Lot</span>
                <ThemeSelectDropdown
                  value={selectedLotNo}
                  onChange={setSelectedLotNo}
                  options={lotOptions}
                  placeholder="Select running lot"
                  searchable
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 sm:h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              {/* Destination Stage */}
              <div className="space-y-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">
                  Destination Stage
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(["Pre-Finishing", "Finishing"] as const).map((st) => {
                    const active = stage === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStage(st)}
                        className={`h-9 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? "border-[#E8C16D] bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                            : "border-[#E7E0D2] bg-white text-slate-600 dark:border-white/[0.1] dark:bg-[#080B11] dark:text-slate-300"
                        }`}
                      >
                        {st} Issue
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Process */}
              <div className="space-y-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Process</span>
                <ThemeSelectDropdown
                  value={processName}
                  onChange={setProcessName}
                  options={PROCESS_OPTIONS}
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 sm:h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              {/* Worksite */}
              <div className="space-y-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Worksite</span>
                <div className="grid grid-cols-2 gap-2">
                  {(["In House", "Out Side"] as const).map((ws) => {
                    const active = worksiteType === ws;
                    return (
                      <button
                        key={ws}
                        type="button"
                        onClick={() => setWorksiteType(ws)}
                        className={`h-9 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? "border-[#E8C16D] bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                            : "border-[#E7E0D2] bg-white text-slate-600 dark:border-white/[0.1] dark:bg-[#080B11] dark:text-slate-300"
                        }`}
                      >
                        {ws}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Receiving Master */}
              <div className="space-y-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">
                  Receiving Master
                </span>
                <ThemeSelectDropdown
                  value={partyId}
                  onChange={setPartyId}
                  options={partyOptions}
                  placeholder="Select master"
                  searchable
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 sm:h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>
            </div>

            <div className="border-t border-[#E7E0D2] p-4 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={handleApplySetup}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#E8C16D] text-xs font-bold text-[#0A0E1A] hover:bg-[#d4af5a] cursor-pointer"
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span>Start Scanning</span>
              </button>
            </div>
          </aside>
        </div>

        {/* Bottom Footer Bar */}
        <section className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <span className="whitespace-nowrap">Prepared By</span>
              <input
                value={preparedBy}
                onChange={(e) => setPreparedBy(e.target.value)}
                className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <span className="whitespace-nowrap">Issued By</span>
              <ThemeSelectDropdown
                value={issuedBy}
                onChange={setIssuedBy}
                options={userOptions}
                placeholder="Select ..."
                searchable
                usePortal
                className="w-36"
                buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <span className="whitespace-nowrap">Checked By</span>
              <ThemeSelectDropdown
                value={checkedBy}
                onChange={setCheckedBy}
                options={userOptions}
                placeholder="Select ..."
                searchable
                usePortal
                className="w-36"
                buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm hover:bg-[#d4af5a] disabled:opacity-60 cursor-pointer ml-auto"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save"}</span>
          </button>
        </section>
      </div>
    </DashboardLayout>
  );
}
