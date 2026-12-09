"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ClipboardList,
  Eye,
  Info,
  Plus,
  Repeat,
  Save,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import { CuttingLotOption, CuttingPartyOption } from "./services/cuttingOrder.service";
import { StitchingIssueRecord } from "./services/stitchingIssue.service";
import {
  SsirBundleRow,
  SsirLotEntry,
  SsirUserOption,
  SubStitchingIssueReturnRecord,
  subStitchingIssueReturnService,
} from "./services/subStitchingIssueReturn.service";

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

const ACTION_TABS = ["Issue", "Return", "Return & Issue"] as const;
type ActionTab = (typeof ACTION_TABS)[number];

const RATE_TYPE_OPTIONS = [
  { value: "Piece", label: "Piece" },
  { value: "Part", label: "Part" },
  { value: "Bundle", label: "Bundle" },
  { value: "Lot", label: "Lot" },
];

const PROCESS_OPTIONS = [
  { value: "Sub Stitching", label: "Sub Stitching" },
  { value: "Kaj", label: "Kaj" },
  { value: "Button", label: "Button" },
  { value: "Overlock", label: "Overlock" },
  { value: "Bar Tack", label: "Bar Tack" },
  { value: "Thread Cutting", label: "Thread Cutting" },
];

export default function CreateSubStitchingIssueReturnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Master data
  const [allRecords, setAllRecords] = useState<SubStitchingIssueReturnRecord[]>(
    []
  );
  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [stitchingIssues, setStitchingIssues] = useState<StitchingIssueRecord[]>(
    []
  );
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [users, setUsers] = useState<SsirUserOption[]>([]);

  // Form state
  const [srNo, setSrNo] = useState("");
  const [entryDate, setEntryDate] = useState(todayIso());
  const [expDate, setExpDate] = useState("");
  const [recordType, setRecordType] = useState<ActionTab>("Issue");
  const [entryMode, setEntryMode] = useState<"Scan" | "Manual">("Manual");
  const [rateType, setRateType] = useState("");
  const [processName, setProcessName] = useState("");

  const [masterId, setMasterId] = useState("");
  const [masterName, setMasterName] = useState("");
  const [masterMobile, setMasterMobile] = useState("");
  const [masterAddress, setMasterAddress] = useState("");
  const [workerName, setWorkerName] = useState("");

  const [selectedLotNos, setSelectedLotNos] = useState<string[]>([]);
  const [bundles, setBundles] = useState<SsirBundleRow[]>([]);
  const [scanInput, setScanInput] = useState("");
  const [scanProductInput, setScanProductInput] = useState("");
  const [scanAction, setScanAction] = useState<"Accept" | "Remove">("Accept");

  const [preparedBy, setPreparedBy] = useState("");
  const [issueBy, setIssueBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");
  const [remarks, setRemarks] = useState("");

  // Drawer
  const [drawerOpen, setDrawerOpen] = useState(!editId);
  const [drawerLotSearch, setDrawerLotSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await subStitchingIssueReturnService.getAll();
      setAllRecords(res.records || []);
      setParties(res.parties || []);
      setStitchingIssues(res.stitchingIssues || []);
      setLots(res.lots || []);
      setUsers(res.users || []);

      if (editId) {
        const found = (res.records || []).find((r) => r.id === editId);
        if (!found) {
          toast.error("Record not found.");
          router.push(
            "/dashboard/production/in-house/stitching/sub-stitching/issue-return"
          );
          return;
        }
        setSrNo(found.srNo || "");
        setEntryDate(toIsoDate(found.entryDate) || todayIso());
        setExpDate(toIsoDate(found.expDate) || "");
        setRecordType(
          ACTION_TABS.includes(found.recordType as ActionTab)
            ? (found.recordType as ActionTab)
            : "Issue"
        );
        setEntryMode(found.entryMode === "Scan" ? "Scan" : "Manual");
        setProcessName(found.processName || "Sub Stitching");
        setMasterId(found.masterId || "");
        setMasterName(found.masterName || "");
        setMasterMobile(found.masterMobile || "");
        setMasterAddress(found.masterAddress || "");
        setWorkerName(found.workerName || "");
        const lotList = Array.isArray(found.lots)
          ? found.lots.map((l) => l.lotNo).filter(Boolean)
          : found.lotNo
          ? found.lotNo.split(",").map((s) => s.trim()).filter(Boolean)
          : [];
        setSelectedLotNos(lotList);
        setBundles(
          Array.isArray(found.bundles)
            ? found.bundles.map((b) => ({ ...b, selected: true }))
            : []
        );
        setPreparedBy(found.preparedBy || res.preparedBy || "");
        setIssueBy(found.issueBy || "");
        setCheckedBy(found.checkedBy || "");
        setRemarks(found.remarks || "");
        setDrawerOpen(false);
      } else {
        setSrNo(res.nextSrNo || "");
        setPreparedBy(res.preparedBy || "");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [editId, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!editId) {
      const timer = setTimeout(() => setDrawerOpen(true), 150);
      return () => clearTimeout(timer);
    }
  }, [editId]);

  // Aggregate prior SubStitchingIssueReturn qty per (lotNo::bundleNo)
  const bundleProgressMap = useMemo(() => {
    const map = new Map<
      string,
      { issued: number; received: number; short: number }
    >();
    for (const rec of allRecords) {
      if (editId && rec.id === editId) continue;
      for (const b of rec.bundles || []) {
        const key = `${String(b.lotNo || "").trim()}::${String(
          b.bundleNo || ""
        ).trim()}`;
        const cur = map.get(key) || { issued: 0, received: 0, short: 0 };
        cur.issued += Number(b.issueQty || 0);
        cur.received += Number(b.receivedQty || 0);
        cur.short += Number(b.shortQty || 0);
        map.set(key, cur);
      }
    }
    return map;
  }, [allRecords, editId]);

  // Pending lots sourced from StitchingIssue (only shown once a Master/Party is selected)
  const pendingDrawerLots = useMemo(() => {
    if (!masterId && !masterName.trim()) return [];
    const map = new Map<
      string,
      {
        lotNo: string;
        productSku: string;
        masterId?: string | null;
        masterName?: string | null;
        qty: number;
      }
    >();

    for (const si of stitchingIssues) {
      if (
        masterName &&
        si.partyName &&
        si.partyName.trim().toLowerCase() !== masterName.trim().toLowerCase()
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
        const q = Number(l.qty || 0) || Number(si.qty || 0) / Math.max(1, siLots.length);
        const existing = map.get(l.lotNo);
        if (existing) {
          existing.qty += q;
        } else {
          map.set(l.lotNo, {
            lotNo: l.lotNo,
            productSku: l.productSku || si.productSku || "",
            masterId: si.partyId,
            masterName: si.partyName,
            qty: q,
          });
        }
      }
    }

    return Array.from(map.values());
  }, [stitchingIssues, masterId, masterName]);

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
      const nextBundles: SsirBundleRow[] = [];

      for (const si of stitchingIssues) {
        for (const b of si.bundles || []) {
          const bLot = String(b.lotNo || si.lotNo || "").trim();
          if (!lotSet.has(bLot)) continue;
          const bNo = String(b.bundleNo || "").trim();
          const bQty = Number(b.qty ?? b.bundleQty ?? 0);
          const prog = bundleProgressMap.get(`${bLot}::${bNo}`) || {
            issued: 0,
            received: 0,
            short: 0,
          };
          const pending = Math.max(0, bQty - prog.received - prog.short);
          nextBundles.push({
            selected: true,
            bundleNo: bNo,
            lotNo: bLot,
            productSku: String(b.productSku || si.productSku || ""),
            size: String(b.size || "FREE"),
            bundleQty: bQty,
            mainReturnQty: prog.received,
            pendingQty: pending,
            issueQty: recordType === "Return" ? 0 : pending,
            receivedQty: recordType === "Issue" ? 0 : Math.max(0, prog.issued - prog.received - prog.short),
            shortQty: 0,
            remarks: b.remarks || "",
          });
        }
      }

      // Fallback to ProductionTarget lot if no StitchingIssue bundles
      for (const ln of lotList) {
        if (!nextBundles.some((b) => b.lotNo === ln)) {
          const pt = lots.find((l) => l.lotNo === ln);
          if (pt) {
            const totalQty = Number(pt.totalQty || 0);
            const prog = bundleProgressMap.get(`${ln}::${ln}-B1`) || {
              issued: 0,
              received: 0,
              short: 0,
            };
            const pending = Math.max(0, totalQty - prog.received - prog.short);
            nextBundles.push({
              selected: true,
              bundleNo: `${ln}-B1`,
              lotNo: ln,
              productSku: pt.productSku || "",
              size: "ALL",
              bundleQty: totalQty,
              mainReturnQty: prog.received,
              pendingQty: pending,
              issueQty: recordType === "Return" ? 0 : pending,
              receivedQty: recordType === "Issue" ? 0 : prog.issued,
              shortQty: 0,
              remarks: "",
            });
          }
        }
      }

      setBundles(nextBundles);
    },
    [stitchingIssues, lots, bundleProgressMap, recordType]
  );

  const handleToggleDrawerLot = (lotNo: string) => {
    setSelectedLotNos((prev) => {
      const exists = prev.includes(lotNo);
      const next = exists ? prev.filter((x) => x !== lotNo) : [...prev, lotNo];
      syncLotBundles(next);
      return next;
    });
  };

  const handlePartySelect = (id: string) => {
    setMasterId(id);
    const found = parties.find((p) => p.id === id);
    if (found) {
      setMasterName(found.partyName);
      setMasterMobile(found.mobile || "");
      setMasterAddress(found.address || "");
    }
  };

  const handleScanBundle = (e: React.FormEvent) => {
    e.preventDefault();
    const q = scanInput.trim().toLowerCase();
    const pq = scanProductInput.trim().toLowerCase();
    if (!q && !pq) return;
    let matched = false;
    setBundles((prev) =>
      prev.map((b) => {
        const hitBundle =
          q && (b.bundleNo.toLowerCase() === q || b.lotNo.toLowerCase() === q);
        const hitProduct = pq && (b.productSku || "").toLowerCase().includes(pq);
        if (hitBundle || hitProduct) {
          matched = true;
          if (scanAction === "Remove") {
            return {
              ...b,
              selected: false,
              issueQty: 0,
              receivedQty: 0,
            };
          }
          return {
            ...b,
            selected: true,
            issueQty: recordType === "Return" ? 0 : b.pendingQty,
            receivedQty: recordType === "Issue" ? 0 : b.pendingQty,
          };
        }
        return b;
      })
    );
    if (matched) {
      toast.success(
        `${scanAction === "Accept" ? "Accepted" : "Removed"} matching bundle(s)`
      );
      setScanInput("");
      setScanProductInput("");
    } else {
      toast.error(`No matching bundle found.`);
    }
  };

  const allSelected = useMemo(
    () => bundles.length > 0 && bundles.every((b) => b.selected !== false),
    [bundles]
  );

  const bundleTotals = useMemo(() => {
    return bundles.reduce(
      (acc, b) => {
        if (b.selected === false) return acc;
        return {
          issueQty: acc.issueQty + Number(b.issueQty || 0),
          receivedQty: acc.receivedQty + Number(b.receivedQty || 0),
          shortQty: acc.shortQty + Number(b.shortQty || 0),
        };
      },
      { issueQty: 0, receivedQty: 0, shortQty: 0 }
    );
  }, [bundles]);

  const handleSave = async () => {
    if (!masterName.trim()) {
      toast.error("Please select a Master.");
      setDrawerOpen(true);
      return;
    }

    const activeBundles = bundles.filter((b) => b.selected !== false);
    if (activeBundles.length === 0) {
      toast.error("Please select at least one Lot / Bundle.");
      return;
    }

    const lotEntries: SsirLotEntry[] = selectedLotNos.map((ln) => {
      const lotInfo = pendingDrawerLots.find((l) => l.lotNo === ln);
      const lotBundles = activeBundles.filter((b) => b.lotNo === ln);
      return {
        lotNo: ln,
        productSku:
          lotInfo?.productSku || lotBundles[0]?.productSku || "",
        qty: lotBundles.reduce(
          (s, b) =>
            s + Number(b.issueQty || 0) + Number(b.receivedQty || 0),
          0
        ),
      };
    });

    const payload = {
      srNo: srNo.trim(),
      entryDate,
      expDate: expDate || null,
      recordType,
      entryMode,
      processName,
      lotNo: lotEntries.map((l) => l.lotNo).join(", "),
      productSku: lotEntries.map((l) => l.productSku).filter(Boolean).join(", "),
      masterId: masterId || null,
      masterName: masterName.trim(),
      masterMobile,
      masterAddress,
      workerName: workerName.trim(),
      lots: lotEntries,
      bundles: activeBundles,
      issueQty: bundleTotals.issueQty,
      receivedQty: bundleTotals.receivedQty,
      shortQty: bundleTotals.shortQty,
      remarks: remarks.trim(),
      preparedBy: preparedBy.trim(),
      issueBy: issueBy.trim(),
      checkedBy: checkedBy.trim(),
      status: recordType === "Return" ? "Completed" : "Open",
    };

    try {
      setSaving(true);
      if (editId) {
        await subStitchingIssueReturnService.update(editId, payload);
        toast.success("Sub stitching record updated.");
      } else {
        await subStitchingIssueReturnService.create(payload);
        toast.success("Sub stitching record saved.");
      }
      router.push(
        "/dashboard/production/in-house/stitching/sub-stitching/issue-return"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save record");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editId) return;
    try {
      setSaving(true);
      await subStitchingIssueReturnService.remove(editId);
      toast.success("Sub stitching record deleted.");
      router.push(
        "/dashboard/production/in-house/stitching/sub-stitching/issue-return"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setSaving(false);
    }
  };

  const partyDropdownOptions = useMemo(
    () => parties.map((p) => ({ value: p.id, label: p.partyName })),
    [parties]
  );

  const userDropdownOptions = useMemo(
    () => users.map((u) => ({ value: u.name, label: u.name })),
    [users]
  );

  return (
    <DashboardLayout title="ISSUE & RETURN [ Sub Stitching ]">
      <div className="space-y-4 font-sans min-w-0 w-full">
        {/* Top Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <Repeat className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                  ISSUE &amp; RETURN [ Sub Stitching ]
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sub Stitching • {recordType} ({entryMode})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/dashboard/production/in-house/stitching/sub-stitching/issue-return"
                  )
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] px-4 py-2 text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition-all cursor-pointer min-h-[40px]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to List</span>
              </button>

              <div className="h-10 px-3.5 rounded-xl sm:rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-xs sm:text-sm flex items-center justify-center whitespace-nowrap select-all">
                {srNo || "SSIR/2026-2027/1"}
              </div>
            </div>
          </div>
        </section>

        {/* Sub-header Bar: Lot pill + Date + Select Master */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/70 dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white font-mono">
              Lot. {selectedLotNos.length > 0 ? selectedLotNos.join(", ") : "-"}
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <div className="w-36">
                <DatePicker
                  allowInput
                  value={entryDate}
                  onChange={(_, str) => setEntryDate(str || todayIso())}
                  placeholder="YYYY-MM-DD"
                  dateFormat="yyyy-MM-dd"
                  className="w-full"
                  buttonClassName="h-9 px-3 rounded-full text-xs font-semibold border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>

              <button
                type="button"
                onClick={() => setDrawerOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{masterName || "Select Master"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Main Split Workspace + Slide-out Drawer */}
        <div
          className={`relative min-w-0 w-full overflow-x-clip ${
            drawerOpen ? "min-h-[calc(100vh-250px)] sm:min-h-[560px]" : ""
          }`}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left Panel: Bundle Details */}
              <section className="lg:col-span-4 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm flex flex-col space-y-3 min-h-[380px]">
                <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                  Bundle Details
                </h2>

                <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] flex-1">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                        <th className="py-2.5 px-2.5">Bundle No.</th>
                        <th className="py-2.5 px-2.5 text-right">Bundle Qty.</th>
                        <th className="py-2.5 px-2.5 text-right">
                          Main Return.
                        </th>
                        <th className="py-2.5 px-2.5 text-right">
                          Pending Qty.
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                      {bundles.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-16 text-center text-slate-400"
                          >
                            No bundles for this lot.
                          </td>
                        </tr>
                      ) : (
                        bundles.map((b, idx) => (
                          <tr
                            key={`left-${b.bundleNo}-${idx}`}
                            className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02]"
                          >
                            <td className="py-2 px-2.5 font-mono font-bold text-[#0A0E1A] dark:text-white">
                              <div>{b.bundleNo}</div>
                              <div className="text-[10px] text-slate-400 font-normal">
                                {b.lotNo} • {b.size}
                              </div>
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono">
                              <div>{b.bundleQty}</div>
                              <div className="text-[9px] text-slate-400 font-sans">PCS</div>
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono text-emerald-500">
                              <div>{b.mainReturnQty}</div>
                              <div className="text-[9px] text-slate-400 font-sans">PCS</div>
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                              <div>{b.pendingQty}</div>
                              <div className="text-[9px] text-slate-400 font-sans font-normal">PCS</div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Right Panel: Issue / Return / Return & Issue */}
              <section className="lg:col-span-8 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm flex flex-col space-y-3 min-h-[380px]">
                {/* Tabs + Scan/Manual toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E7E0D2]/70 dark:border-white/[0.08]">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11]">
                    {ACTION_TABS.map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setRecordType(tab)}
                        className={`h-7 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                          recordType === tab
                            ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                            : "text-slate-500 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>

                  <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11]">
                    {(["Scan", "Manual"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setEntryMode(m)}
                        className={`h-7 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          entryMode === m
                            ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                            : "text-slate-500 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {bundles.length === 0 ? (
                  <div className="flex-1 grid place-items-center py-16 text-xs text-slate-400">
                    Select a Master and Lot to begin.
                  </div>
                ) : (
                  <div className="space-y-3 flex-1 flex flex-col">
                    {/* Rate Type + Process List + Worker List + Scan Bar */}
                    <div className="flex flex-wrap items-center gap-2">
                      <ThemeSelectDropdown
                        value={rateType}
                        onChange={setRateType}
                        options={RATE_TYPE_OPTIONS}
                        placeholder="Rate Type"
                        usePortal
                        className="w-28 sm:w-32"
                        buttonClassName="w-full justify-between !h-8 !min-h-0 !py-0 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                      />

                      <ThemeSelectDropdown
                        value={processName}
                        onChange={setProcessName}
                        options={PROCESS_OPTIONS}
                        placeholder="Process List"
                        usePortal
                        className="w-32 sm:w-36"
                        buttonClassName="w-full justify-between !h-8 !min-h-0 !py-0 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                      />

                      <ThemeSelectDropdown
                        value={workerName}
                        onChange={setWorkerName}
                        options={userDropdownOptions}
                        placeholder="Worker List"
                        searchable
                        usePortal
                        className="w-32 sm:w-36"
                        buttonClassName="w-full justify-between !h-8 !min-h-0 !py-0 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                      />

                      {entryMode === "Scan" && (
                        <form
                          onSubmit={handleScanBundle}
                          className="flex flex-wrap items-center gap-1.5 ml-auto"
                        >
                          <input
                            type="text"
                            value={scanInput}
                            onChange={(e) => setScanInput(e.target.value)}
                            placeholder="Scan Bundle Barcode"
                            className="h-8 w-36 px-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                          />
                          <input
                            type="text"
                            value={scanProductInput}
                            onChange={(e) => setScanProductInput(e.target.value)}
                            placeholder="Scan Product Barcode"
                            className="h-8 w-36 px-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                          />
                          <div className="inline-flex items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] p-0.5">
                            {(["Accept", "Remove"] as const).map((act) => (
                              <button
                                key={act}
                                type="button"
                                onClick={() => setScanAction(act)}
                                className={`h-7 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                                  scanAction === act
                                    ? "bg-[#E8C16D] text-[#0A0E1A]"
                                    : "text-slate-400 hover:text-white"
                                }`}
                              >
                                {act}
                              </button>
                            ))}
                          </div>
                          <button type="submit" className="hidden" />
                        </form>
                      )}
                    </div>

                    {!processName && (
                      <div className="flex items-center gap-2 text-[11px] font-medium text-amber-500">
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Process not selected yet — showing all issuable entries. Qty becomes editable once a Process is selected, and the list will re-filter/re-cap for that process.
                        </span>
                      </div>
                    )}

                    {/* Bundles Action Table */}
                    <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] flex-1">
                      <table className="w-full text-left border-collapse min-w-[680px]">
                        <thead>
                          <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                            {entryMode === "Manual" && (
                              <th className="py-2.5 px-2.5 w-10 text-center">
                                <input
                                  type="checkbox"
                                  checked={allSelected}
                                  onChange={(e) =>
                                    setBundles((prev) =>
                                      prev.map((b) => ({
                                        ...b,
                                        selected: e.target.checked,
                                      }))
                                    )
                                  }
                                  className="rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                                />
                              </th>
                            )}
                            <th className="py-2.5 px-3">Bundle No</th>
                            <th className="py-2.5 px-3 text-right">
                              Pending Qty
                            </th>
                            {(recordType === "Issue" ||
                              recordType === "Return & Issue") && (
                              <th className="py-2.5 px-3 text-right">
                                Issue Qty
                              </th>
                            )}
                            {(recordType === "Return" ||
                              recordType === "Return & Issue") && (
                              <>
                                <th className="py-2.5 px-3 text-right">
                                  Received Qty
                                </th>
                                <th className="py-2.5 px-3 text-right">
                                  Short Qty
                                </th>
                              </>
                            )}
                            <th className="py-2.5 px-3">Remark</th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                          {bundles.map((row, idx) => (
                            <tr
                              key={`act-${row.bundleNo}-${idx}`}
                              className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"
                            >
                              {entryMode === "Manual" && (
                                <td className="py-2 px-2.5 text-center">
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
                                    className="rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                                  />
                                </td>
                              )}
                              <td className="py-2 px-3 font-mono font-bold text-[#0A0E1A] dark:text-white">
                                {row.bundleNo}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {entryMode === "Scan" && (
                                    <Tag className="w-3 h-3 text-sky-400" />
                                  )}
                                  <div>
                                    <div>{row.pendingQty}</div>
                                    <div className="text-[9px] text-slate-400 font-sans">
                                      PCS
                                    </div>
                                  </div>
                                </div>
                              </td>
                              {(recordType === "Issue" ||
                                recordType === "Return & Issue") && (
                                <td className="py-2 px-3 text-right">
                                  <input
                                    type="number"
                                    min={0}
                                    step="any"
                                    disabled={!processName}
                                    value={row.issueQty}
                                    onChange={(e) => {
                                      const val = Number(e.target.value) || 0;
                                      setBundles((prev) =>
                                        prev.map((b, i) =>
                                          i === idx ? { ...b, issueQty: val } : b
                                        )
                                      );
                                    }}
                                    className="h-7 w-20 px-2 text-right font-mono text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] outline-none focus:border-[#E8C16D] disabled:opacity-50"
                                  />
                                </td>
                              )}
                              {(recordType === "Return" ||
                                recordType === "Return & Issue") && (
                                <>
                                  <td className="py-2 px-3 text-right">
                                    <input
                                      type="number"
                                      min={0}
                                      step="any"
                                      disabled={!processName}
                                      value={row.receivedQty}
                                      onChange={(e) => {
                                        const val = Number(e.target.value) || 0;
                                        setBundles((prev) =>
                                          prev.map((b, i) =>
                                            i === idx
                                              ? { ...b, receivedQty: val }
                                              : b
                                          )
                                        );
                                      }}
                                      className="h-7 w-20 px-2 text-right font-mono text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] outline-none focus:border-[#E8C16D] disabled:opacity-50"
                                    />
                                  </td>
                                  <td className="py-2 px-3 text-right">
                                    <input
                                      type="number"
                                      min={0}
                                      step="any"
                                      disabled={!processName}
                                      value={row.shortQty}
                                      onChange={(e) => {
                                        const val = Number(e.target.value) || 0;
                                        setBundles((prev) =>
                                          prev.map((b, i) =>
                                            i === idx
                                              ? { ...b, shortQty: val }
                                              : b
                                          )
                                        );
                                      }}
                                      className="h-7 w-20 px-2 text-right font-mono text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] outline-none focus:border-[#E8C16D] disabled:opacity-50"
                                    />
                                  </td>
                                </>
                              )}
                              <td className="py-2 px-3">
                                <input
                                  type="text"
                                  value={row.remarks || ""}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setBundles((prev) =>
                                      prev.map((b, i) =>
                                        i === idx ? { ...b, remarks: val } : b
                                      )
                                    );
                                  }}
                                  className="h-7 w-full min-w-[90px] px-2.5 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>

                        <tfoot>
                          <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold">
                            <td
                              colSpan={entryMode === "Manual" ? 2 : 1}
                              className="py-2 px-3"
                            >
                              Total
                            </td>
                            <td className="py-2 px-3 text-right font-mono">
                              <div>
                                {bundles.reduce(
                                  (s, b) => s + Number(b.pendingQty || 0),
                                  0
                                )}
                              </div>
                              <div className="text-[9px] text-slate-400 font-sans font-normal">
                                PCS
                              </div>
                            </td>
                            {(recordType === "Issue" ||
                              recordType === "Return & Issue") && (
                              <td className="py-2 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                                <div>{bundleTotals.issueQty}</div>
                                <div className="text-[9px] text-slate-400 font-sans font-normal">
                                  PCS
                                </div>
                              </td>
                            )}
                            {(recordType === "Return" ||
                              recordType === "Return & Issue") && (
                              <>
                                <td className="py-2 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                  <div>{bundleTotals.receivedQty}</div>
                                  <div className="text-[9px] text-slate-400 font-sans font-normal">
                                    PCS
                                  </div>
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                  <div>{bundleTotals.shortQty}</div>
                                  <div className="text-[9px] text-slate-400 font-sans font-normal">
                                    PCS
                                  </div>
                                </td>
                              </>
                            )}
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Bottom Footer Bar */}
            <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
              <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap xl:flex-nowrap items-center gap-2.5 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      Prepared By
                    </span>
                    <input
                      type="text"
                      value={preparedBy}
                      onChange={(e) => setPreparedBy(e.target.value)}
                      className="h-9 w-28 xl:w-28 px-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      Issue By
                    </span>
                    <ThemeSelectDropdown
                      value={issueBy}
                      onChange={setIssueBy}
                      options={userDropdownOptions}
                      placeholder="Select .."
                      usePortal
                      className="w-28 xl:w-32"
                      buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      Checked By
                    </span>
                    <ThemeSelectDropdown
                      value={checkedBy}
                      onChange={setCheckedBy}
                      options={userDropdownOptions}
                      placeholder="Select .."
                      usePortal
                      className="w-28 xl:w-32"
                      buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      Remarks
                    </span>
                    <input
                      type="text"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Write remarks"
                      className="h-9 w-32 xl:w-36 px-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      Exp. Required Date
                    </span>
                    <div className="w-32 xl:w-36">
                      <DatePicker
                        allowInput
                        value={expDate}
                        onChange={(_, str) => setExpDate(str || "")}
                        placeholder="Date & Time"
                        dateFormat="yyyy-MM-dd"
                        className="w-full"
                        buttonClassName="h-9 px-3 rounded-full text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 ml-auto shrink-0">
                  {editId && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleDelete}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl sm:rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving || loading}
                    onClick={handleSave}
                    className="inline-flex items-center justify-center gap-2 h-9 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{saving ? "Saving..." : editId ? "Update" : "Save"}</span>
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Backdrop + Slide-over Master Details & Pending Lots Drawer */}
          <div
            className={`absolute inset-0 z-30 bg-black/10 dark:bg-black/60 backdrop-blur-sm transition-opacity duration-300 rounded-2xl sm:rounded-3xl ${
              drawerOpen
                ? "opacity-100 pointer-events-auto"
                : "opacity-0 pointer-events-none"
            }`}
            onClick={() => setDrawerOpen(false)}
          />

          <div
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-white/[0.08] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out overflow-hidden ${
              drawerOpen
                ? "translate-x-0 pointer-events-auto"
                : "translate-x-full pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Master Details &amp; Pending Lots
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 sm:px-6 pb-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              {/* Select Party */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    Select Party
                  </span>
                  <ThemeSelectDropdown
                    value={masterId}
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

                {/* Party Summary */}
                <div className="flex items-stretch gap-3">
                  <div className="w-20 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400 shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                  <div className="flex-1 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Name</div>
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {masterName || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Mobile</div>
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {masterMobile || "—"}
                      </div>
                    </div>
                    <div className="col-span-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Address</div>
                      <div className="font-semibold text-slate-900 dark:text-white line-clamp-2">
                        {masterAddress || "—"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pending Lots Table */}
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
                  <div className="max-h-60 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FEFAEE] dark:bg-[#0F1626] border-b border-slate-200 dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] sticky top-0 z-10">
                          <th className="py-2 px-2.5 text-center w-10">No.</th>
                          <th className="py-2 px-2 text-center w-10" />
                          <th className="py-2 px-2.5">
                            Lot No / Product SKU
                          </th>
                          <th className="py-2 px-2.5 text-right">Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {visibleDrawerLots.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-10 text-center">
                              <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                                  <ClipboardList className="w-4 h-4" />
                                </div>
                                <span className="text-xs font-semibold">
                                  No pending Lots
                                </span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          visibleDrawerLots.map((l, idx) => {
                            const checked = selectedLotNos.includes(l.lotNo);
                            return (
                              <tr
                                key={l.lotNo}
                                onClick={() => handleToggleDrawerLot(l.lotNo)}
                                className={`cursor-pointer transition-colors ${
                                  checked
                                    ? "bg-[#FFF9EC] dark:bg-[#1A160E]"
                                    : "hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.03]"
                                }`}
                              >
                                <td className="py-2 px-2.5 text-center font-mono text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-2 text-center">
                                  <span
                                    className={`w-5 h-5 rounded-full border inline-flex items-center justify-center ${
                                      checked
                                        ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                                        : "border-slate-300 dark:border-white/[0.25] text-slate-400"
                                    }`}
                                  >
                                    <Check className="w-3 h-3" />
                                  </span>
                                </td>
                                <td className="py-2 px-2.5">
                                  <div className="font-mono font-bold text-slate-900 dark:text-white">
                                    {l.lotNo}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-400 truncate max-w-[200px]">
                                    {l.productSku || "-"}
                                  </div>
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                                  {l.qty}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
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
          setParties((prev) => [formatted, ...prev]);
          setMasterId(formatted.id);
          setMasterName(formatted.partyName);
          setMasterMobile(formatted.mobile);
          setMasterAddress(formatted.address);
          setLedgerModalOpen(false);
        }}
      />
    </DashboardLayout>
  );
}
