"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  Printer,
  Save,
  ScanLine,
  Search,
  Shirt,
  SlidersHorizontal,
  Trash2,
  Undo2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import CircleSelectButton from "@/components/ui/CircleSelectButton";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import { CuttingLotOption, CuttingPartyOption } from "./services/cuttingOrder.service";
import { StitchingIssueRecord } from "./services/stitchingIssue.service";
import {
  SaveStitchingReturnPayload,
  SrBundleRow,
  SrLotEntry,
  SrUserOption,
  StitchingReturnRecord,
  stitchingReturnService,
} from "./services/stitchingReturn.service";

const LIST_PATH = "/dashboard/production/in-house/stitching/return";
const WORKSITE_OPTIONS = [
  { value: "In House", label: "In House" },
  { value: "Out Side", label: "Out Side" },
];

const todayIso = () => new Date().toISOString().slice(0, 10);

function fmtDate(val?: string | null): string {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

interface SrRowExtended extends SrBundleRow {
  pastReturnQty: number;
  pastShortQty: number;
}

export default function CreateStitchingReturnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id") || searchParams.get("edit");
  const initialMode = searchParams.get("mode") === "scan" ? "By Scan" : "By Manual";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [sprNo, setSprNo] = useState("");
  const [returnDate, setReturnDate] = useState(todayIso());
  const [worksiteType, setWorksiteType] = useState("In House");
  const [processName, setProcessName] = useState("Stitching");
  const [returnMode, setReturnMode] = useState<"By Manual" | "By Scan">(initialMode);

  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGstin, setPartyGstin] = useState("");

  const [preparedBy, setPreparedBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");

  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [lotsCatalog, setLotsCatalog] = useState<CuttingLotOption[]>([]);
  const [stitchingIssues, setStitchingIssues] = useState<StitchingIssueRecord[]>([]);
  const [existingReturns, setExistingReturns] = useState<StitchingReturnRecord[]>([]);
  const [users, setUsers] = useState<SrUserOption[]>([]);

  const [selectedLotNos, setSelectedLotNos] = useState<string[]>([]);
  const [bundles, setBundles] = useState<SrRowExtended[]>([]);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [scanInput, setScanInput] = useState("");
  const [scanAction, setScanAction] = useState<"Accept" | "Short" | "Remove">("Accept");
  const [scannedBundles, setScannedBundles] = useState<SrRowExtended[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLotSearch, setDrawerLotSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stitchingReturnService.getAll();
      setParties(Array.isArray(res.parties) ? res.parties : []);
      setLotsCatalog(Array.isArray(res.lots) ? res.lots : []);
      setStitchingIssues(Array.isArray(res.stitchingIssues) ? res.stitchingIssues : []);
      setExistingReturns(Array.isArray(res.returns) ? res.returns : []);
      setUsers(Array.isArray(res.users) ? res.users : []);
      setPreparedBy(res.preparedBy || "");

      if (editId) {
        const rec = (res.returns || []).find((r) => r.id === editId);
        if (rec) {
          setSprNo(rec.sprNo || res.nextSprNo);
          setReturnDate(
            rec.returnDate ? String(rec.returnDate).slice(0, 10) : todayIso()
          );
          setWorksiteType(rec.worksiteType || "In House");
          setProcessName(rec.processName || "Stitching");
          setReturnMode(rec.returnMode === "By Scan" ? "By Scan" : "By Manual");
          setPartyId(rec.partyId || "");
          setPartyName(rec.partyName || "");
          setPartyMobile(rec.partyMobile || "");
          setPartyAddress(rec.partyAddress || "");
          setPartyGstin(rec.partyGstin || "");
          setPreparedBy(rec.preparedBy || res.preparedBy || "");
          setCheckedBy(rec.checkedBy || "");

          const lotList = Array.isArray(rec.lots)
            ? rec.lots.map((l) => l.lotNo).filter(Boolean)
            : rec.lotNo
            ? [rec.lotNo]
            : [];
          setSelectedLotNos(lotList);
          setBundles(
            (Array.isArray(rec.bundles) ? rec.bundles : []).map((b: any) => ({
              ...b,
              pastReturnQty: Number(b.pastReturnQty || 0),
              pastShortQty: Number(b.pastShortQty || 0),
            }))
          );
        } else {
          setSprNo(res.nextSprNo || "SR/2026-2027/1");
        }
      } else {
        setSprNo(res.nextSprNo || "SR/2026-2027/1");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Stitching Return data");
    } finally {
      setLoading(false);
    }
  }, [editId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!editId) {
      const timer = setTimeout(() => setDrawerOpen(true), 150);
      return () => clearTimeout(timer);
    }
    setDrawerOpen(false);
  }, [editId]);

  const pastStatsMap = useMemo(() => {
    const map = new Map<string, { pastReturn: number; pastShort: number }>();
    for (const r of existingReturns) {
      if (editId && r.id === editId) continue;
      for (const b of r.bundles || []) {
        const key = `${String(b.lotNo || r.lotNo || "").trim()}::${String(
          b.bundleNo || ""
        ).trim()}`;
        const cur = map.get(key) || { pastReturn: 0, pastShort: 0 };
        cur.pastReturn += Number(b.returnQty || 0);
        cur.pastShort += Number(b.shortQty || 0);
        map.set(key, cur);
      }
    }
    return map;
  }, [existingReturns, editId]);

  const partyDropdownOptions = useMemo(
    () =>
      parties
        .map((p) => ({
          value: String(p.id),
          label: String(p.partyName || "").trim(),
        }))
        .filter((o) => o.label),
    [parties]
  );

  const userOptions = useMemo(
    () => users.map((u) => ({ value: u.name, label: u.name })),
    [users]
  );

  const handlePartySelect = (selectedId: string) => {
    const found = parties.find((p) => String(p.id) === String(selectedId));
    setPartyId(selectedId);
    setPartyName(found?.partyName || "");
    setPartyMobile(found?.mobile || "");
    setPartyAddress(found?.address || "");
    setPartyGstin(found?.gstin || "");
    if (!editId) {
      setSelectedLotNos([]);
      setBundles([]);
    }
  };

  // Pending Production Targets strictly for the selected Master
  const pendingDrawerLots = useMemo(() => {
    if (!partyId && !partyName) return [];
    const map = new Map<
      string,
      {
        lotNo: string;
        productSku: string;
        spiDate: string;
        qty: number;
        repairingQty: number;
        spiNo: string;
      }
    >();

    for (const si of stitchingIssues) {
      if (partyId && si.partyId && String(si.partyId) !== String(partyId)) continue;
      if (
        partyName &&
        si.partyName &&
        si.partyName.trim().toLowerCase() !== partyName.trim().toLowerCase()
      ) {
        continue;
      }

      const siLots =
        Array.isArray(si.lots) && si.lots.length > 0
          ? si.lots
          : si.lotNo
          ? [{ lotNo: si.lotNo, productSku: si.productSku, qty: si.qty }]
          : [];

      for (const l of siLots) {
        if (!l.lotNo) continue;
        const rawQty =
          Number(l.qty || 0) || Number(si.qty || 0) / Math.max(1, siLots.length);
        const cur = map.get(l.lotNo);
        if (cur) {
          cur.qty += rawQty;
        } else {
          map.set(l.lotNo, {
            lotNo: l.lotNo,
            productSku: l.productSku || si.productSku || "",
            spiDate: si.issueDate || "",
            qty: rawQty,
            repairingQty: 0,
            spiNo: si.spiNo || "",
          });
        }
      }
    }

    return Array.from(map.values());
  }, [stitchingIssues, partyId, partyName]);

  const visibleDrawerLots = useMemo(() => {
    const q = drawerLotSearch.trim().toLowerCase();
    if (!q) return pendingDrawerLots;
    return pendingDrawerLots.filter(
      (l) =>
        l.lotNo.toLowerCase().includes(q) ||
        l.productSku.toLowerCase().includes(q)
    );
  }, [pendingDrawerLots, drawerLotSearch]);

  const syncLotBundles = useCallback(
    (lotList: string[]) => {
      const lotSet = new Set(lotList);
      const nextBundles: SrRowExtended[] = [];

      for (const si of stitchingIssues) {
        if (partyId && si.partyId && String(si.partyId) !== String(partyId)) continue;
        for (const b of si.bundles || []) {
          const bLot = String(b.lotNo || si.lotNo || "").trim();
          if (!lotSet.has(bLot)) continue;
          const bNo = String(b.bundleNo || "").trim();
          const issued = Number(b.qty ?? (b as any).bundleQty ?? 0);
          const stats = pastStatsMap.get(`${bLot}::${bNo}`) || {
            pastReturn: 0,
            pastShort: 0,
          };
          const pending = Math.max(0, issued - stats.pastReturn - stats.pastShort);

          if (!nextBundles.some((x) => x.lotNo === bLot && x.bundleNo === bNo)) {
            const retVal = returnMode === "By Scan" ? 0 : pending;
            nextBundles.push({
              selected: returnMode === "By Scan" ? false : true,
              bundleNo: bNo,
              lotNo: bLot,
              productSku: String(b.productSku || si.productSku || ""),
              size: String(b.size || "FREE"),
              spiNo: si.spiNo || "",
              issuedQty: issued,
              pastReturnQty: stats.pastReturn,
              pastShortQty: stats.pastShort,
              pendingQty: pending,
              availableQty: pending,
              returnQty: retVal,
              shortQty: 0,
              remarks: "",
            });
          }
        }
      }

      for (const ln of lotList) {
        if (!nextBundles.some((b) => b.lotNo === ln)) {
          const catLot = lotsCatalog.find((l) => l.lotNo === ln);
          const total = Number(catLot?.totalQty || 0);
          const stats = pastStatsMap.get(`${ln}::B-1`) || {
            pastReturn: 0,
            pastShort: 0,
          };
          const pending = Math.max(0, total - stats.pastReturn - stats.pastShort);
          const retVal = returnMode === "By Scan" ? 0 : pending;
          nextBundles.push({
            selected: returnMode === "By Scan" ? false : true,
            bundleNo: "B-1",
            lotNo: ln,
            productSku: catLot?.productSku || "",
            size: "FREE",
            issuedQty: total,
            pastReturnQty: stats.pastReturn,
            pastShortQty: stats.pastShort,
            pendingQty: pending,
            availableQty: pending,
            returnQty: retVal,
            shortQty: 0,
            remarks: "",
          });
        }
      }

      setBundles(nextBundles);
    },
    [stitchingIssues, partyId, pastStatsMap, lotsCatalog, returnMode]
  );

  const toggleLotSelection = (lotNo: string) => {
    const next = selectedLotNos.includes(lotNo)
      ? selectedLotNos.filter((x) => x !== lotNo)
      : [...selectedLotNos, lotNo];
    setSelectedLotNos(next);
    syncLotBundles(next);
  };

  const openScanModal = () => {
    if (!partyId && !partyName) {
      toast.error("Please select a Master first.");
      return;
    }
    setScannedBundles(bundles);
    setScanInput("");
    setScanAction("Accept");
    setScanModalOpen(true);
  };

  // All pending bundles issued to the currently selected Master (for barcode lookup)
  const masterPendingBundles = useMemo<SrRowExtended[]>(() => {
    if (!partyId && !partyName) return [];
    const list: SrRowExtended[] = [];
    for (const si of stitchingIssues) {
      if (partyId && si.partyId && String(si.partyId) !== String(partyId)) continue;
      if (
        partyName &&
        si.partyName &&
        si.partyName.trim().toLowerCase() !== partyName.trim().toLowerCase()
      ) {
        continue;
      }
      for (const b of si.bundles || []) {
        const bLot = String(b.lotNo || si.lotNo || "").trim();
        const bNo = String(b.bundleNo || "").trim();
        if (!bNo) continue;
        const issued = Number(b.qty ?? (b as any).bundleQty ?? 0);
        const stats = pastStatsMap.get(`${bLot}::${bNo}`) || {
          pastReturn: 0,
          pastShort: 0,
        };
        const pending = Math.max(0, issued - stats.pastReturn - stats.pastShort);
        if (!list.some((x) => x.lotNo === bLot && x.bundleNo === bNo)) {
          list.push({
            selected: true,
            bundleNo: bNo,
            lotNo: bLot,
            productSku: String(b.productSku || si.productSku || ""),
            size: String(b.size || "FREE"),
            spiNo: si.spiNo || "",
            issuedQty: issued,
            pastReturnQty: stats.pastReturn,
            pastShortQty: stats.pastShort,
            pendingQty: pending,
            availableQty: pending,
            returnQty: pending,
            shortQty: 0,
            remarks: "",
          });
        }
      }
    }
    return list;
  }, [stitchingIssues, partyId, partyName, pastStatsMap]);

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = scanInput.trim().toLowerCase();
    if (!code) return;

    if (scanAction === "Remove") {
      const exists = scannedBundles.some(
        (b) =>
          b.bundleNo.trim().toLowerCase() === code ||
          `${b.lotNo}::${b.bundleNo}`.toLowerCase() === code
      );
      if (!exists) {
        toast.error(`Bundle "${scanInput.trim()}" is not in scanned list.`);
      } else {
        setScannedBundles((prev) =>
          prev.filter(
            (b) =>
              b.bundleNo.trim().toLowerCase() !== code &&
              `${b.lotNo}::${b.bundleNo}`.toLowerCase() !== code
          )
        );
      }
      setScanInput("");
      return;
    }

    const found = masterPendingBundles.find(
      (b) =>
        b.bundleNo.trim().toLowerCase() === code ||
        `${b.lotNo}::${b.bundleNo}`.toLowerCase() === code ||
        `${b.lotNo}-${b.bundleNo}`.toLowerCase() === code
    );

    if (!found) {
      toast.error(`Bundle "${scanInput.trim()}" not found for ${partyName || "selected Master"}.`);
      setScanInput("");
      return;
    }

    const pending = Number(found.pendingQty || 0);
    const updatedRow: SrRowExtended = {
      ...found,
      selected: true,
      returnQty: scanAction === "Accept" ? pending : 0,
      shortQty: scanAction === "Short" ? pending : 0,
    };

    setScannedBundles((prev) => {
      const idx = prev.findIndex(
        (x) => x.lotNo === found.lotNo && x.bundleNo === found.bundleNo
      );
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? updatedRow : x));
      }
      return [...prev, updatedRow];
    });
    setScanInput("");
  };

  const handleSaveScannedBundles = () => {
    const lots = Array.from(new Set(scannedBundles.map((b) => b.lotNo).filter(Boolean)));
    setSelectedLotNos(lots);
    setBundles(scannedBundles);
    setScanModalOpen(false);
    setDrawerOpen(false);
  };

  const updateBundle = (idx: number, patch: Partial<SrRowExtended>) => {
    setBundles((prev) =>
      prev.map((b, i) => {
        if (i !== idx) return b;
        const next = { ...b, ...patch };
        const maxQty = Number(next.pendingQty ?? next.issuedQty ?? 0);
        if (patch.returnQty !== undefined) {
          const clamped = Math.max(0, Math.min(maxQty, Number(patch.returnQty) || 0));
          next.returnQty = clamped;
          next.shortQty = Math.max(0, maxQty - clamped);
        } else if (patch.shortQty !== undefined) {
          const clampedShort = Math.max(0, Math.min(maxQty, Number(patch.shortQty) || 0));
          next.shortQty = clampedShort;
          next.returnQty = Math.max(0, maxQty - clampedShort);
        }
        return next;
      })
    );
  };

  const activeLotMeta = useMemo(() => {
    if (selectedLotNos.length === 0) return null;
    const firstLot = selectedLotNos[0];
    const cat = lotsCatalog.find((l) => l.lotNo === firstLot) as any;
    const iss = stitchingIssues.find(
      (i) => i.lotNo === firstLot || (i.lots || []).some((l) => l.lotNo === firstLot)
    );
    return {
      lotNo: selectedLotNos.join(", "),
      sku: cat?.productSku || iss?.productSku || bundles[0]?.productSku || "—",
      category: cat?.category || "—",
      refParty: cat?.partyName || "—",
      brand: cat?.brand || "—",
      imageUrl: cat?.imageUrl || "",
    };
  }, [selectedLotNos, lotsCatalog, stitchingIssues, bundles]);

  const totals = useMemo(() => {
    return {
      issuedQty: bundles.reduce((s, b) => s + (Number(b.issuedQty) || 0), 0),
      pastReturnQty: bundles.reduce((s, b) => s + (Number(b.pastReturnQty) || 0), 0),
      pastShortQty: bundles.reduce((s, b) => s + (Number(b.pastShortQty) || 0), 0),
      pendingQty: bundles.reduce((s, b) => s + (Number(b.pendingQty) || 0), 0),
      shortQty: bundles.reduce((s, b) => s + (Number(b.shortQty) || 0), 0),
      returnQty: bundles.reduce((s, b) => s + (Number(b.returnQty) || 0), 0),
    };
  }, [bundles]);

  const handleSave = async () => {
    if (!partyId && !partyName) {
      toast.error("Please select a Master / Party.");
      setDrawerOpen(true);
      return;
    }
    const activeBundles = bundles.filter(
      (b) => b.selected !== false && ((Number(b.returnQty) || 0) > 0 || (Number(b.shortQty) || 0) > 0)
    );
    if (activeBundles.length === 0) {
      toast.error("Please select a Lot and enter Return / Short quantities.");
      setDrawerOpen(true);
      return;
    }

    setSaving(true);
    try {
      const lotMap = new Map<string, SrLotEntry>();
      for (const b of activeBundles) {
        const cur = lotMap.get(b.lotNo) || {
          lotNo: b.lotNo,
          productSku: b.productSku,
          spiNo: b.spiNo,
          bundleCount: 0,
          returnQty: 0,
          shortQty: 0,
        };
        cur.bundleCount = (cur.bundleCount || 0) + 1;
        cur.returnQty = (cur.returnQty || 0) + (Number(b.returnQty) || 0);
        cur.shortQty = (cur.shortQty || 0) + (Number(b.shortQty) || 0);
        lotMap.set(b.lotNo, cur);
      }

      const payload: SaveStitchingReturnPayload = {
        sprNo: sprNo || undefined,
        returnDate,
        worksiteType,
        processName,
        returnMode,
        lotNo: Array.from(lotMap.keys()).join(", "),
        productSku: activeBundles[0]?.productSku || "",
        partyId: partyId || null,
        partyName: partyName || null,
        partyMobile: partyMobile || null,
        partyAddress: partyAddress || null,
        partyGstin: partyGstin || null,
        lots: Array.from(lotMap.values()),
        bundles: activeBundles,
        bundleCount: activeBundles.length,
        returnQty: totals.returnQty,
        shortQty: totals.shortQty,
        totalAmount: 0,
        remarks: activeBundles.map((b) => b.remarks).filter(Boolean).join("; "),
        preparedBy,
        checkedBy,
        status: totals.shortQty > 0 ? "Partial" : "Completed",
      };

      if (editId) {
        await stitchingReturnService.update(editId, payload);
        toast.success("Stitching Return updated.");
      } else {
        await stitchingReturnService.create(payload);
        toast.success("Stitching Return saved.");
      }
      router.push(LIST_PATH);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Stitching Return");
    } finally {
      setSaving(false);
    }
  };

  const handlePrintShortRemark = (b: SrRowExtended) => {
    const shortQty = Number(b.shortQty) || 0;
    const remarkText = String(b.remarks || "").trim();
    if (shortQty <= 0 || !remarkText) {
      toast.error("Print only allowed for remark of short qty.");
      return;
    }

    const win = window.open("", "_blank", "width=480,height=520");
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`
      <html>
        <head>
          <title>Short Qty Remark - ${b.bundleNo}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #111; }
            .card { border: 1px solid #333; border-radius: 8px; padding: 16px; }
            h2 { margin: 0 0 12px; font-size: 16px; border-bottom: 1px solid #ccc; padding-bottom: 8px; }
            .row { display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px; }
            .label { font-weight: bold; color: #555; }
            .remark { margin-top: 10px; padding: 10px; background: #f7f7f7; border-radius: 6px; font-size: 13px; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>Short Qty Remark Slip</h2>
            <div class="row"><span class="label">SR No.:</span><span>${sprNo || "-"}</span></div>
            <div class="row"><span class="label">Date:</span><span>${fmtDate(returnDate)}</span></div>
            <div class="row"><span class="label">Master / Party:</span><span>${partyName || "-"}</span></div>
            <div class="row"><span class="label">Lot No.:</span><span>${b.lotNo}</span></div>
            <div class="row"><span class="label">Bundle No.:</span><span>${b.bundleNo}</span></div>
            <div class="row"><span class="label">Short Qty.:</span><span>${shortQty}</span></div>
            <div class="remark"><strong>Remark:</strong> ${remarkText.replace(/</g, "&lt;")}</div>
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleDelete = async () => {
    if (!editId) return;
    setDeleting(true);
    try {
      await stitchingReturnService.remove(editId);
      toast.success("Stitching Return deleted.");
      router.push(LIST_PATH);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Stitching Return");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout fitViewport title="Return [ Stitching ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Top Header */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Undo2 className="w-4 h-4" />
            </div>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0A0E1A] dark:text-white">
              Return [ Stitching ]
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={() => router.push(LIST_PATH)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] px-3.5 h-9 text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition-all cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to List</span>
            </button>
            <div className="h-9 px-3.5 rounded-xl border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-xs flex items-center justify-center whitespace-nowrap select-all">
              {sprNo || "SR/2026-2027/1"}
            </div>
            <div className="w-36">
              <DatePicker
                allowInput
                value={returnDate}
                onChange={(_, str) => setReturnDate(str || todayIso())}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-full"
                buttonClassName="h-9 px-3 rounded-xl text-xs font-semibold border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>
          </div>
        </section>

        {/* Sub-header Bar with Product & Party Summary Chip */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-end gap-2.5">

          {/* Summary Chip — toggles Party Details drawer */}
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="flex items-center gap-3 px-3 py-1.5 rounded-2xl border border-[#E8C16D]/45 bg-[#FFF9EC]/70 dark:bg-[#080B11] hover:border-[#E8C16D] transition-colors text-left overflow-x-auto max-w-full cursor-pointer ml-auto"
          >
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-white/10 border border-[#E7E0D2] dark:border-white/10 flex items-center justify-center shrink-0 overflow-hidden">
              {activeLotMeta?.imageUrl ? (
                <img
                  src={activeLotMeta.imageUrl}
                  alt="Product"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Shirt className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
              )}
            </div>

            <div className="flex items-center gap-3 sm:gap-4 text-[11px] divide-x divide-[#E7E0D2] dark:divide-white/10">
              {activeLotMeta?.lotNo && (
                <div className="pr-1">
                  <div className="text-[10px] text-slate-400">LOT NO.</div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    {activeLotMeta.lotNo}
                  </div>
                </div>
              )}
              <div className={activeLotMeta?.lotNo ? "pl-3 pr-1" : "pr-1"}>
                <div className="text-[10px] text-slate-400">SKU</div>
                <div className="font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                  {activeLotMeta?.sku || "—"}
                </div>
              </div>
              <div className="pl-3 pr-1">
                <div className="text-[10px] text-slate-400">Category</div>
                <div className="font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                  {activeLotMeta?.category || "—"}
                </div>
              </div>
              <div className="pl-3 pr-1">
                <div className="text-[10px] text-slate-400">Ref. Party</div>
                <div className="font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                  {activeLotMeta?.refParty || "—"}
                </div>
              </div>
              <div className="pl-3 pr-1">
                <div className="text-[10px] text-slate-400">Brand</div>
                <div className="font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                  {activeLotMeta?.brand || "—"}
                </div>
              </div>
              <div className="pl-3 pr-1">
                <div className="text-[10px] text-slate-400">Worksite</div>
                <div className="font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                  {worksiteType}
                </div>
              </div>
              <div className="pl-3">
                <div className="text-[10px] text-slate-400">Party</div>
                <div className="font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-2 whitespace-nowrap">
                  {partyName || "Select Party"}
                </div>
              </div>
            </div>
          </button>
        </section>

        {/* Main Workspace + Slide-out Drawer */}
        <div
          className="relative flex-1 min-h-0 min-w-0 w-full overflow-hidden"
        >
          {/* Main Size Details Table */}
          <section className="h-full min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm">
            <div className="shrink-0 text-xs font-bold text-[#0A0E1A] dark:text-white mb-2.5">
              Size Details.
            </div>

            <div className="flex-1 min-h-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-auto">
              <table className="w-full text-left border-collapse min-w-[920px]">
                <thead>
                  <tr className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="py-2.5 px-3 w-12">No.</th>
                    <th className="py-2.5 px-3">Bundle No.</th>
                    <th className="py-2.5 px-3 text-right">Issue Qty.</th>
                    <th className="py-2.5 px-3 text-right">Past Return Qty.</th>
                    <th className="py-2.5 px-3 text-right">Past Short Qty.</th>
                    <th className="py-2.5 px-3 text-right">Pending Qty.</th>
                    <th className="py-2.5 px-3 text-right">Short Qty.</th>
                    <th className="py-2.5 px-3 text-right">Received Qty.</th>
                    <th className="py-2.5 px-3">Remark.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="py-16 text-center text-slate-400">
                        Loading...
                      </td>
                    </tr>
                  ) : bundles.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-16 text-center">
                        <div className="flex flex-col items-center gap-2 text-slate-400">
                          <div className="w-10 h-10 rounded-xl bg-[#E8C16D]/15 text-[#E8C16D] flex items-center justify-center">
                            <ClipboardList className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-medium">No data available</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    bundles.map((b, idx) => (
                      <tr
                        key={`${b.lotNo}-${b.bundleNo}-${idx}`}
                        className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                        <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">
                          {b.bundleNo}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold">
                          {b.issuedQty || 0}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-500">
                          {b.pastReturnQty || 0}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-500">
                          {b.pastShortQty || 0}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold">
                          {b.pendingQty || 0}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            max={b.pendingQty || 0}
                            value={b.shortQty}
                            onChange={(e) =>
                              updateBundle(idx, { shortQty: Number(e.target.value) })
                            }
                            className="w-20 px-2.5 py-1 rounded-full text-right text-xs border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            max={b.pendingQty || 0}
                            value={b.returnQty}
                            onChange={(e) =>
                              updateBundle(idx, { returnQty: Number(e.target.value) })
                            }
                            className="w-20 px-2.5 py-1 rounded-full text-right text-xs border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={b.remarks || ""}
                              onChange={(e) =>
                                updateBundle(idx, { remarks: e.target.value })
                              }
                              placeholder="Enter remark"
                              className="flex-1 min-w-[140px] px-3 py-1 rounded-full text-xs border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                            />
                            <button
                              type="button"
                              onClick={() => handlePrintShortRemark(b)}
                              className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                              title="Print Short Qty Remark"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-[#FEFAEE]/60 dark:bg-[#0B101C] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-xs">
                    <td colSpan={2} className="py-2.5 px-3" />
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span className="text-[11px] font-normal text-slate-400 mr-2">
                        Total:
                      </span>
                      {totals.issuedQty}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span className="text-[11px] font-normal text-slate-400 mr-2">
                        Total:
                      </span>
                      {totals.pastReturnQty}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span className="text-[11px] font-normal text-slate-400 mr-2">
                        Total:
                      </span>
                      {totals.pastShortQty}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span className="text-[11px] font-normal text-slate-400 mr-2">
                        Total:
                      </span>
                      {totals.pendingQty}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span className="text-[11px] font-normal text-slate-400 mr-2">
                        Total:
                      </span>
                      {totals.shortQty}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span className="text-[11px] font-normal text-slate-400 mr-2">
                        Total:
                      </span>
                      {totals.returnQty}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* Drawer Backdrop */}
          <div
            onClick={() => setDrawerOpen(false)}
            className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/10 dark:bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
              drawerOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
          />

          {/* Right Slide-Over Drawer: Party Details */}
          <div
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-white/[0.08] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out overflow-hidden ${
              drawerOpen ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Party Details
              </h2>

              <div className="flex items-center gap-2 ml-auto">
                <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                  Worksite Type
                </span>
                <ThemeSelectDropdown
                  value={worksiteType}
                  onChange={setWorksiteType}
                  options={WORKSITE_OPTIONS}
                  usePortal
                  className="w-32"
                  buttonClassName="w-full justify-between h-8 px-3 text-xs font-semibold rounded-xl border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="px-4 sm:px-6 pb-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              {/* Select Master Card */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    Select Master
                  </span>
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
                    className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] cursor-pointer shrink-0"
                    title="Add Master"
                  >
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
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {partyName || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Mobile</div>
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {partyMobile || "—"}
                      </div>
                    </div>
                    <div className="col-span-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Address</div>
                      <div className="font-semibold text-slate-900 dark:text-white line-clamp-2">
                        {partyAddress || "—"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Scan Barcode Button (By Scan) or Pending Production Targets (By Manual) */}
              {returnMode === "By Scan" ? (
                (partyId || partyName) && (
                  <button
                    type="button"
                    onClick={openScanModal}
                    className="w-full h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/90 dark:hover:bg-white text-[#0A0E1A] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
                  >
                    <ScanLine className="w-4 h-4" />
                    <span>Scan Barcode</span>
                  </button>
                )
              ) : (
                (partyId || partyName) && (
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
                    <button
                      type="button"
                      onClick={() => setDrawerLotSearch("")}
                      className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden">
                    <div className="max-h-60 overflow-y-auto custom-scrollbar">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FEFAEE] dark:bg-[#0F1626] border-b border-slate-200 dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] sticky top-0 z-10">
                            <th className="py-2 px-2.5 w-10">No.</th>
                            <th className="py-2 px-2 w-10">Select.</th>
                            <th className="py-2 px-2.5">Lot No.</th>
                            <th className="py-2 px-2.5">SPI Date.</th>
                            <th className="py-2 px-2.5 text-right">Qty.</th>
                            <th className="py-2 px-2.5 text-right">Repairing Qty.</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                          {visibleDrawerLots.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-4 py-10 text-center">
                                <div className="flex flex-col items-center gap-2 text-slate-400">
                                  <div className="w-9 h-9 rounded-full bg-[#E8C16D]/15 text-[#E8C16D] flex items-center justify-center">
                                    <ClipboardList className="w-4 h-4" />
                                  </div>
                                  <span className="text-xs font-medium">
                                    No pending production targets
                                  </span>
                                </div>
                              </td>
                            </tr>
                          ) : (
                            visibleDrawerLots.map((lot, idx) => (
                              <tr
                                key={lot.lotNo}
                                onClick={() => toggleLotSelection(lot.lotNo)}
                                className="cursor-pointer hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.03]"
                              >
                                <td className="py-2 px-2.5 text-slate-500">
                                  {idx + 1}
                                </td>
                                <td
                                  className="py-2 px-2 text-center"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <CircleSelectButton
                                    checked={selectedLotNos.includes(lot.lotNo)}
                                    onClick={() =>
                                      setSelectedLotNos((prev) =>
                                        prev.includes(lot.lotNo)
                                          ? prev.filter((x) => x !== lot.lotNo)
                                          : [...prev, lot.lotNo]
                                      )
                                    }
                                  />
                                </td>
                                <td className="py-2 px-2.5">
                                  <div className="font-semibold text-slate-900 dark:text-white">
                                    {lot.lotNo}
                                  </div>
                                  {lot.productSku && (
                                    <div className="text-[10px] text-slate-400">
                                      {lot.productSku}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 px-2.5 whitespace-nowrap text-slate-500">
                                  {fmtDate(lot.spiDate)}
                                </td>
                                <td className="py-2 px-2.5 text-right font-semibold text-slate-900 dark:text-white">
                                  {lot.qty}
                                </td>
                                <td className="py-2 px-2.5 text-right text-slate-500">
                                  {lot.repairingQty}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
                )
              )}
            </div>
          </div>
        </div>

        {/* Bottom Footer Bar */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-500 dark:text-slate-400">
                Prepared By.
              </span>
              <span className="h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] inline-flex items-center font-semibold text-[#0A0E1A] dark:text-white min-w-[110px]">
                {preparedBy || "—"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-500 dark:text-slate-400">
                Checked By.
              </span>
              <div className="w-40">
                <ThemeSelectDropdown
                  value={checkedBy}
                  onChange={setCheckedBy}
                  options={userOptions}
                  placeholder="Select ..."
                  usePortal
                  className="w-full"
                  buttonClassName="w-full justify-between h-9 px-3 rounded-xl text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11]"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {editId && (
              <button
                type="button"
                disabled={deleting || saving}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-bold border border-rose-500/30 bg-rose-500/10 text-rose-500 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deleting ? "Deleting..." : "Delete"}</span>
              </button>
            )}
            <button
              type="button"
              disabled={saving || deleting}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl text-xs font-bold bg-[#E8C16D] hover:bg-[#dfb558] text-[#0A0E1A] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "Saving..." : editId ? "Update" : "Save"}</span>
            </button>
          </div>
        </section>
      </div>

      {scanModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-5xl rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0B0E14] shadow-2xl flex flex-col lg:flex-row overflow-hidden max-h-[88vh]">
            {/* Left Sidebar */}
            <div className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2]/60 dark:bg-[#0F1626] p-4 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
                  <ScanLine className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-[#0A0E1A] dark:text-white">
                    Scan Product
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Stitching return
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] p-3 space-y-2.5">
                <div className="w-12 h-12 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#0F1626] flex items-center justify-center overflow-hidden">
                  {activeLotMeta?.imageUrl ? (
                    <img
                      src={activeLotMeta.imageUrl}
                      alt="Product"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Shirt className="w-5 h-5 text-[#B88728] dark:text-[#E8C16D]" />
                  )}
                </div>
                <div className="text-xs border-t border-[#E7E0D2]/70 dark:border-white/[0.06] pt-2">
                  <div className="text-[10px] text-slate-400">SKU</div>
                  <div className="font-semibold text-[#0A0E1A] dark:text-white truncate">
                    {scannedBundles[0]?.productSku || activeLotMeta?.sku || "—"}
                  </div>
                </div>
                <div className="text-xs border-t border-[#E7E0D2]/70 dark:border-white/[0.06] pt-2">
                  <div className="text-[10px] text-slate-400">Ref</div>
                  <div className="font-semibold text-[#0A0E1A] dark:text-white truncate">
                    {activeLotMeta?.refParty || "—"}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Workspace */}
            <div className="flex-1 flex flex-col min-w-0">
              <div className="p-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-[180px]">
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                    MASTER
                  </div>
                  <div className="h-9 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white flex items-center">
                    {partyName || "—"}
                  </div>
                </div>

                <form
                  onSubmit={handleScanSubmit}
                  className="flex flex-wrap items-end gap-2 ml-auto"
                >
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                      BARCODE
                    </div>
                    <div className="relative">
                      <ScanLine className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoFocus
                        value={scanInput}
                        onChange={(e) => setScanInput(e.target.value)}
                        placeholder="Scan barcode here..."
                        className="h-9 w-52 pl-8 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                  </div>

                  <div className="inline-flex items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] p-0.5 h-9">
                    {(["Accept", "Short", "Remove"] as const).map((act) => (
                      <button
                        key={act}
                        type="button"
                        onClick={() => setScanAction(act)}
                        className={`h-7 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          scanAction === act
                            ? "bg-[#E8C16D] text-[#0A0E1A]"
                            : "text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        {act}
                      </button>
                    ))}
                  </div>
                </form>
              </div>

              <div className="flex-1 overflow-auto p-4">
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[740px]">
                    <thead>
                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                        <th className="py-2.5 px-3 w-10">No.</th>
                        <th className="py-2.5 px-3">Bundle No.</th>
                        <th className="py-2.5 px-3 text-right">Issue Qty.</th>
                        <th className="py-2.5 px-3 text-right">Previous Qty.</th>
                        <th className="py-2.5 px-3 text-right">Prev. Short Qty.</th>
                        <th className="py-2.5 px-3 text-right">Pending Qty.</th>
                        <th className="py-2.5 px-3 text-right">Received Qty.</th>
                        <th className="py-2.5 px-3 text-right">Short Qty.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                      {scannedBundles.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-16 text-center">
                            <div className="flex flex-col items-center gap-2 text-slate-400">
                              <div className="w-10 h-10 rounded-xl bg-[#E8C16D]/15 text-[#E8C16D] flex items-center justify-center">
                                <ClipboardList className="w-5 h-5" />
                              </div>
                              <span className="text-xs font-medium">
                                No data available
                              </span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        scannedBundles.map((b, idx) => (
                          <tr key={`${b.lotNo}-${b.bundleNo}-${idx}`}>
                            <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">
                              <div>{b.bundleNo}</div>
                              <div className="text-[10px] font-normal text-slate-400">
                                {b.lotNo}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right">{b.issuedQty || 0}</td>
                            <td className="py-2 px-3 text-right text-slate-500">
                              {b.pastReturnQty || 0}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-500">
                              {b.pastShortQty || 0}
                            </td>
                            <td className="py-2 px-3 text-right font-semibold">
                              {b.pendingQty || 0}
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                              {b.returnQty}
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-rose-600 dark:text-rose-400">
                              {b.shortQty}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  • {scannedBundles.length} bundle scanned
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setScanModalOpen(false)}
                    className="h-9 px-4 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveScannedBundles}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-bold bg-[#E8C16D] hover:bg-[#dfb558] text-[#0A0E1A] cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <LedgerBookModal
        isOpen={ledgerModalOpen}
        onClose={() => setLedgerModalOpen(false)}
        onPartyCreated={(newParty: Party) => {
          const opt: CuttingPartyOption = {
            id: String(newParty.id),
            partyName: newParty.partyName || "",
            mobile: newParty.phone || "",
            address: [
              newParty.addressLine1,
              newParty.addressLine2,
              newParty.city,
              newParty.state,
            ]
              .filter(Boolean)
              .join(", "),
            gstin: newParty.gstin || "",
          };
          setParties((prev) => [opt, ...prev]);
          setPartyId(opt.id);
          setPartyName(opt.partyName);
          setPartyMobile(opt.mobile);
          setPartyAddress(opt.address);
          setPartyGstin(opt.gstin);
          setLedgerModalOpen(false);
        }}
      />
    </DashboardLayout>
  );
}
