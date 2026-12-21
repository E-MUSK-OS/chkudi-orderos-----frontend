"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ClipboardList,
  Eye,
  FileText,
  Info,
  Plus,
  Save,
  Search,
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
import { CuttingPartyOption } from "./services/cuttingOrder.service";
import { PsiUserOption } from "./services/preStitchingIssue.service";
import {
  PreFinishingInvoiceRecord,
  PfivItemRow,
  PfivLotEntry,
  PfivAddLessBreakdown,
  PreFinishingInvoiceReturnRef,
  preFinishingInvoiceService,
} from "./services/preFinishingInvoice.service";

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

function addDaysToIso(baseIso: string, days: number): string {
  const d = baseIso ? new Date(baseIso) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + (Number.isFinite(days) ? days : 0));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const INVOICE_TYPE_OPTIONS = [
  { value: "URD Tax Invoice", label: "URD Tax Invoice" },
  { value: "Tax Invoice", label: "Tax Invoice" },
  { value: "Retail Invoice", label: "Retail Invoice" },
];

export default function CreatePreFinishingInvoiceView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Reference data
  const [allInvoices, setAllInvoices] = useState<PreFinishingInvoiceRecord[]>([]);
  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [preFinishingReturns, setPreFinishingReturns] = useState<
    PreFinishingInvoiceReturnRef[]
  >([]);
  const [users, setUsers] = useState<PsiUserOption[]>([]);

  // Form fields
  const [pfivNo, setPfivNo] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(todayIso());
  const [dueDays, setDueDays] = useState<string>("");
  const [dueDate, setDueDate] = useState("");
  const [partyBillNo, setPartyBillNo] = useState("");
  const [invoiceType, setInvoiceType] = useState("");
  const [brokerName, setBrokerName] = useState("");
  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGstin, setPartyGstin] = useState("");
  const [selectedReturnIds, setSelectedReturnIds] = useState<string[]>([]);
  const [items, setItems] = useState<PfivItemRow[]>([]);
  const [addPercent, setAddPercent] = useState(0);
  const [lessPercent, setLessPercent] = useState(0);
  const [gstPercent, setGstPercent] = useState(0);
  const [gstType, setGstType] = useState<"intra" | "inter">("intra");
  const [tdsPercent, setTdsPercent] = useState(0);
  const [tcsPercent, setTcsPercent] = useState(0);
  const [addLessModalOpen, setAddLessModalOpen] = useState(false);
  const [roundOff, setRoundOff] = useState<number>(0);
  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("");

  // Drawer
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await preFinishingInvoiceService.getAll();
      setAllInvoices(Array.isArray(res.invoices) ? res.invoices : []);
      setParties(Array.isArray(res.parties) ? res.parties : []);
      setPreFinishingReturns(
        Array.isArray(res.preFinishingReturns) ? res.preFinishingReturns : []
      );
      setUsers(Array.isArray(res.users) ? res.users : []);

      if (editId) {
        const found = (res.invoices || []).find(
          (inv: PreFinishingInvoiceRecord) => inv.id === editId
        );
        if (!found) {
          toast.error("Pre Finishing Invoice record not found");
          router.push("/dashboard/production/in-house/pre-finishing/invoice");
          return;
        }
        setPfivNo(found.pfivNo || "");
        setInvoiceDate(toIsoDate(found.invoiceDate) || todayIso());
        setDueDays(found.dueDays ? String(found.dueDays) : "");
        setDueDate(toIsoDate(found.dueDate));
        setPartyBillNo(found.partyBillNo || "");
        setInvoiceType(found.invoiceType || "");
        setBrokerName(found.brokerName || "");
        setPartyId(found.partyId || "");
        setPartyName(found.partyName || "");
        setPartyMobile(found.partyMobile || "");
        setPartyAddress(found.partyAddress || "");
        setPartyGstin(found.partyGstin || "");
        setSelectedReturnIds(Array.isArray(found.returnIds) ? found.returnIds : []);
        setItems(
          Array.isArray(found.items)
            ? found.items.map((it) => ({
                ...it,
                grossAmount: it.grossAmount ?? (Number(it.qty) || 0) * (Number(it.rate) || 0),
                shortQty: Number(it.shortQty || 0),
                shortQtyRate: Number(it.shortQtyRate || 0),
                deductAmount:
                  it.deductAmount ?? (Number(it.shortQty) || 0) * (Number(it.shortQtyRate) || 0),
              }))
            : []
        );
        const storedBreakdown = found.addLessBreakdown;
        if (storedBreakdown) {
          setAddPercent(Number(storedBreakdown.addPercent) || 0);
          setLessPercent(Number(storedBreakdown.lessPercent) || 0);
          setGstPercent(Number(storedBreakdown.gstPercent) || 0);
          setGstType(storedBreakdown.gstType === "inter" ? "inter" : "intra");
          setTdsPercent(Number(storedBreakdown.tdsPercent) || 0);
          setTcsPercent(Number(storedBreakdown.tcsPercent) || 0);
        } else {
          const legacyBase = Math.max(
            0,
            Number(found.grossAmount || 0) - Number(found.deductAmount || 0)
          );
          const legacyAdjustment = Number(found.addLessAmount || 0);
          setAddPercent(legacyBase > 0 && legacyAdjustment > 0 ? (legacyAdjustment / legacyBase) * 100 : 0);
          setLessPercent(legacyBase > 0 && legacyAdjustment < 0 ? (Math.abs(legacyAdjustment) / legacyBase) * 100 : 0);
          setGstPercent(0);
          setGstType("intra");
          setTdsPercent(0);
          setTcsPercent(0);
        }
        setRoundOff(Number(found.roundOff || 0));
        setRemarks(found.remarks || "");
        setPreparedBy(found.preparedBy || res.preparedBy || "");
        setPartyDrawerOpen(false);
      } else {
        setPfivNo(res.nextPfivNo || "");
        setPreparedBy(res.preparedBy || "");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load form data");
    } finally {
      setLoading(false);
    }
  }, [editId, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!editId) {
      const timer = setTimeout(() => setPartyDrawerOpen(true), 150);
      return () => clearTimeout(timer);
    }
  }, [editId]);

  // Already billed return IDs (excluding current invoice when editing)
  const billedReturnIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const inv of allInvoices) {
      if (editId && inv.id === editId) continue;
      for (const rId of inv.returnIds || []) {
        set.add(String(rId));
      }
    }
    return set;
  }, [allInvoices, editId]);

  const pendingReturnsForParty = useMemo(() => {
    if (!partyId) return [];
    const selectedPartyName = String(
      parties.find((party) => party.id === partyId)?.partyName || partyName || ""
    )
      .trim()
      .toLowerCase();
    return preFinishingReturns.filter((r) => {
      if (billedReturnIdSet.has(r.id)) return false;
      if (r.partyId) return r.partyId === partyId;
      const returnPartyName = String(r.partyName || "").trim().toLowerCase();
      return Boolean(selectedPartyName && returnPartyName === selectedPartyName);
    });
  }, [preFinishingReturns, billedReturnIdSet, partyId, parties, partyName]);

  const syncSelectedReturnItems = useCallback(
    (returnIdsList: string[]) => {
      const nextItems: PfivItemRow[] = [];
      for (const rId of returnIdsList) {
        const psr = preFinishingReturns.find((r) => r.id === rId);
        if (!psr) continue;
        const rate = Number(psr.processRate || 0);
        const lotsArr =
          Array.isArray(psr.lots) && psr.lots.length > 0
            ? psr.lots
            : [
                {
                  lotNo: psr.lotNo,
                  productSku: psr.productSku,
                  returnQty: psr.returnQty,
                  shortQty: psr.shortQty,
                },
              ];

        for (const l of lotsArr) {
          const q = Number(l.returnQty ?? psr.returnQty ?? 0);
          const sq = Number(l.shortQty ?? psr.shortQty ?? 0);
          const gross = q * rate;
          nextItems.push({
            returnId: psr.id,
            pfrNo: psr.pfrNo,
            partyChallanNo: psr.partyChallanNo || "",
            lotNo: l.lotNo || psr.lotNo || "",
            productSku: l.productSku || psr.productSku || "",
            processName: psr.processName || "-",
            hsnCode: "",
            qty: q,
            rate,
            grossAmount: gross,
            shortQty: sq,
            shortQtyRate: 0,
            deductAmount: 0,
            taxPct: 0,
            amount: gross,
          });
        }
      }
      setItems(nextItems);
    },
    [preFinishingReturns]
  );

  const handleToggleReturn = (ret: PreFinishingInvoiceReturnRef) => {
    setSelectedReturnIds((prev) => {
      const nextIds = prev.includes(ret.id)
        ? prev.filter((x) => x !== ret.id)
        : [...prev, ret.id];
      syncSelectedReturnItems(nextIds);
      return nextIds;
    });
  };

  const handlePartySelect = (id: string) => {
    if (id !== partyId) {
      setSelectedReturnIds([]);
      setItems([]);
    }
    setPartyId(id);
    const p = parties.find((item) => item.id === id);
    if (p) {
      setPartyName(p.partyName || "");
      setPartyMobile(p.mobile || "");
      setPartyAddress(p.address || "");
      setPartyGstin(p.gstin || "");
    } else {
      setPartyName("");
      setPartyMobile("");
      setPartyAddress("");
      setPartyGstin("");
    }
  };

  const handleUpdateItem = (
    idx: number,
    field: keyof PfivItemRow,
    val: string | number
  ) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const updated = { ...row, [field]: val };
        const q = Number(updated.qty) || 0;
        const r = Number(updated.rate) || 0;
        const sq = Number(updated.shortQty) || 0;
        const sqRate = Number(updated.shortQtyRate) || 0;
        const gross = q * r;
        const deduct = sq * sqRate;
        updated.grossAmount = gross;
        updated.deductAmount = deduct;
        updated.amount = gross - deduct;
        return updated;
      })
    );
  };

  const totalQty = useMemo(
    () => items.reduce((s, it) => s + (Number(it.qty) || 0), 0),
    [items]
  );

  const grossAmountTotal = useMemo(
    () =>
      items.reduce(
        (s, it) => s + (Number(it.grossAmount ?? (Number(it.qty) || 0) * (Number(it.rate) || 0))),
        0
      ),
    [items]
  );

  const totalDeductAmount = useMemo(
    () => items.reduce((s, it) => s + (Number(it.deductAmount) || 0), 0),
    [items]
  );

  const amountBeforeAddLess = Math.max(0, grossAmountTotal - totalDeductAmount);
  const addLessBreakdown: PfivAddLessBreakdown = useMemo(() => {
    const money = (value: number) => Number(value.toFixed(2));
    const addAmount = money((amountBeforeAddLess * Math.max(0, addPercent)) / 100);
    const lessAmount = money((amountBeforeAddLess * Math.max(0, lessPercent)) / 100);
    const beforeGstAmount = money(amountBeforeAddLess + addAmount - lessAmount);
    const gstAmount = money((beforeGstAmount * Math.max(0, gstPercent)) / 100);
    const sgstAmount = gstType === "intra" ? money(gstAmount / 2) : 0;
    const cgstAmount = gstType === "intra" ? money(gstAmount - sgstAmount) : 0;
    const igstAmount = gstType === "inter" ? gstAmount : 0;
    const afterGstAmount = money(beforeGstAmount + gstAmount);
    const tdsAmount = money((afterGstAmount * Math.max(0, tdsPercent)) / 100);
    const tcsAmount = money((afterGstAmount * Math.max(0, tcsPercent)) / 100);
    const adjustmentAmount = money(addAmount - lessAmount + gstAmount - tdsAmount + tcsAmount);
    return {
      addPercent,
      lessPercent,
      gstPercent,
      gstType,
      tdsPercent,
      tcsPercent,
      addAmount,
      lessAmount,
      beforeGstAmount,
      gstAmount,
      sgstAmount,
      cgstAmount,
      igstAmount,
      afterGstAmount,
      tdsAmount,
      tcsAmount,
      adjustmentAmount,
    };
  }, [amountBeforeAddLess, addPercent, lessPercent, gstPercent, gstType, tdsPercent, tcsPercent]);
  const addLessAmount = addLessBreakdown.adjustmentAmount;
  const subTotalAfterDeduct = amountBeforeAddLess + addLessAmount;

  const roundOffValue = useMemo(() => {
    if (roundOff !== 0) return Number(roundOff) || 0;
    return 0;
  }, [roundOff]);

  const netAmount = useMemo(
    () => subTotalAfterDeduct + roundOffValue,
    [subTotalAfterDeduct, roundOffValue]
  );

  const handleSave = async () => {
    if (!partyName.trim() && !partyId) {
      toast.error("Please select a Party");
      setPartyDrawerOpen(true);
      return;
    }

    if (items.length === 0) {
      toast.error("Select at least one Pre Finishing return to invoice");
      setPartyDrawerOpen(true);
      return;
    }

    const lotsMap = new Map<string, PfivLotEntry>();
    const challanSet = new Set<string>();
    for (const it of items) {
      if (it.partyChallanNo && it.partyChallanNo.trim()) {
        challanSet.add(it.partyChallanNo.trim());
      }
      if (it.lotNo) {
        const prev = lotsMap.get(it.lotNo);
        if (prev) {
          prev.qty = (prev.qty || 0) + (Number(it.qty) || 0);
        } else {
          lotsMap.set(it.lotNo, {
            lotNo: it.lotNo,
            productSku: it.productSku || "",
            pfrNo: it.pfrNo || "",
            partyChallanNo: it.partyChallanNo || "",
            qty: Number(it.qty) || 0,
          });
        }
      }
    }

    const payload = {
      pfivNo: pfivNo.trim(),
      invoiceDate: invoiceDate || todayIso(),
      dueDays: Number(dueDays) || 0,
      dueDate: dueDate || null,
      partyBillNo: partyBillNo.trim(),
      invoiceType: invoiceType || "Tax Invoice",
      brokerName: brokerName.trim(),
      partyId: partyId || null,
      partyName: partyName.trim() || null,
      partyMobile: partyMobile.trim() || null,
      partyAddress: partyAddress.trim() || null,
      partyGstin: partyGstin.trim() || null,
      lots: Array.from(lotsMap.values()),
      partyChallanNos: Array.from(challanSet),
      returnIds: selectedReturnIds,
      items,
      qty: totalQty,
      grossAmount: grossAmountTotal,
      deductAmount: totalDeductAmount,
      addLessAmount,
      addLessBreakdown,
      roundOff: Number(roundOff) || 0,
      roundOffValue,
      subTotal: addLessBreakdown.beforeGstAmount,
      taxAmount: addLessBreakdown.gstAmount,
      additionalExpense:
        addLessBreakdown.addAmount -
        addLessBreakdown.lessAmount -
        addLessBreakdown.tdsAmount +
        addLessBreakdown.tcsAmount,
      netAmount,
      paidAmount: 0,
      remarks: remarks.trim(),
      preparedBy: preparedBy.trim(),
    };

    setSaving(true);
    try {
      if (editId) {
        await preFinishingInvoiceService.update(editId, payload);
        toast.success("Pre Finishing Invoice updated");
      } else {
        await preFinishingInvoiceService.create(payload);
        toast.success("Pre Finishing Invoice saved");
      }
      router.push("/dashboard/production/in-house/pre-finishing/invoice");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save Pre Finishing Invoice"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editId) return;
    setSaving(true);
    try {
      await preFinishingInvoiceService.remove(editId);
      toast.success("Deleted Pre Finishing Invoice");
      setConfirmDeleteOpen(false);
      router.push("/dashboard/production/in-house/pre-finishing/invoice");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
      setSaving(false);
    }
  };

  const partyDropdownOptions = useMemo(
    () => parties.map((p) => ({ value: p.id, label: p.partyName })),
    [parties]
  );

  const brokerDropdownOptions = useMemo(
    () => [
      { value: "", label: "Select Agent / Broker" },
      ...users.map((u) => ({ value: u.name, label: u.name })),
      ...parties.map((p) => ({ value: p.partyName, label: p.partyName })),
    ],
    [users, parties]
  );

  const visibleDrawerReturns = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return pendingReturnsForParty;
    return pendingReturnsForParty.filter(
      (r) =>
        (r.pfrNo || "").toLowerCase().includes(q) ||
        (r.partyChallanNo || "").toLowerCase().includes(q) ||
        (r.lotNo || "").toLowerCase().includes(q) ||
        (r.productSku || "").toLowerCase().includes(q)
    );
  }, [pendingReturnsForParty, drawerSearch]);

  return (
    <DashboardLayout title="Invoice [ Pre Finishing ]" fitViewport>
      <div className="h-full min-h-0 flex flex-col gap-3 font-sans min-w-0 w-full overflow-hidden">
        {/* 1. Top Header Bar */}
        <section className="shrink-0 min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <FileText className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 space-y-1">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Invoice [ Pre Finishing ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Pre Finishing Invoice Billing
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto lg:ml-auto shrink-0">
              <button
                type="button"
                onClick={() =>
                  router.push("/dashboard/production/in-house/pre-finishing/invoice")
                }
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition-all cursor-pointer min-h-[40px] sm:h-11 w-full sm:w-auto whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Back to List</span>
              </button>

              <div className="h-10 sm:h-11 px-2.5 sm:px-3.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-[11px] sm:text-sm flex items-center justify-center whitespace-nowrap select-all w-full sm:w-auto">
                {pfivNo || "PFIV/2026-2027/1"}
              </div>

              <div className="col-span-2 sm:col-span-1 w-full sm:w-40">
                <DatePicker
                  allowInput
                  value={invoiceDate}
                  onChange={(_, str) => {
                    const nextDate = str || todayIso();
                    setInvoiceDate(nextDate);
                    if (dueDays && Number(dueDays) > 0) {
                      setDueDate(addDaysToIso(nextDate, Number(dueDays)));
                    }
                  }}
                  placeholder="YYYY-MM-DD"
                  dateFormat="yyyy-MM-dd"
                  className="w-full"
                  buttonClassName="h-10 sm:h-11 px-2.5 rounded-2xl text-xs sm:text-sm font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Sub-header Bar */}
        <section className="shrink-0 min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
                  Invoice Type
                </span>
                <ThemeSelectDropdown
                  value={invoiceType}
                  onChange={setInvoiceType}
                  options={INVOICE_TYPE_OPTIONS}
                  placeholder="Select Invoice Type"
                  usePortal
                  className="flex-1 sm:flex-none sm:w-44 min-w-0"
                  buttonClassName="w-full justify-between h-9 px-3.5 text-xs font-semibold rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
                  Party Bill No
                </span>
                <input
                  type="text"
                  value={partyBillNo}
                  onChange={(e) => setPartyBillNo(e.target.value)}
                  placeholder="Party Bill No"
                  className="h-9 flex-1 sm:flex-none sm:w-44 min-w-0 px-3.5 text-xs font-semibold rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <button
                type="button"
                onClick={() => setPartyDrawerOpen((v) => !v)}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] text-xs font-bold shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition-all cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="truncate max-w-[160px]">
                  {partyName || "Select Party"}
                </span>
              </button>

              <input
                type="number"
                min={0}
                value={dueDays}
                onChange={(e) => {
                  const val = e.target.value;
                  setDueDays(val);
                  if (val && Number(val) >= 0) {
                    setDueDate(addDaysToIso(invoiceDate, Number(val)));
                  }
                }}
                placeholder=""
                className="h-9 w-12 px-2 text-center font-mono text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
              <span className="text-slate-400 font-bold">-</span>
              <input
                type="text"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                placeholder=""
                className="h-9 w-36 px-3 text-xs font-semibold rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>
          </div>
        </section>

        {/* 3. Main Content Area (Scoped for Slide-over Drawer) */}
        <div
          className="relative flex-1 min-h-0 min-w-0 w-full overflow-hidden"
        >
          <div className="h-full min-h-0 flex flex-col gap-3.5">
            {/* Items Table Card */}
            <section className="flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
              <div
                className={`flex-1 min-h-0 w-full overflow-x-auto ${
                  items.length > 0 ? "overflow-y-auto" : "overflow-y-hidden"
                } custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]`}
              >
                <table className="w-full text-left border-collapse min-w-[1160px]">
                  <thead>
                    <tr className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-center w-12">No.</th>
                      <th className="py-2.5 px-3">Product SKU &amp; Lot.</th>
                      <th className="py-2.5 px-3">Return No.</th>
                      <th className="py-2.5 px-3">Process Name.</th>
                      {editId ? (
                        <>
                          <th className="py-2.5 px-3">Party Challan No.</th>
                          <th className="py-2.5 px-3">HSN Code.</th>
                        </>
                      ) : (
                        <>
                          <th className="py-2.5 px-3">HSN Code.</th>
                          <th className="py-2.5 px-3">Party Challan No.</th>
                        </>
                      )}
                      <th className="py-2.5 px-3 text-right">Received Qty.</th>
                      <th className="py-2.5 px-3 text-right">Process Rate.</th>
                      <th className="py-2.5 px-3 text-right">Gross Amount</th>
                      <th className="py-2.5 px-3 text-right">Short Qty.</th>
                      <th className="py-2.5 px-3 text-right">
                        <span className="inline-flex items-center justify-end gap-1">
                          <span>Short Qty Rate.</span>
                          <Info className="w-3 h-3 text-slate-400" />
                        </span>
                      </th>
                      <th className="py-2.5 px-3 text-right">Deduct Amount</th>
                      <th className="py-2.5 px-3 text-right">Amount.</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {loading ? (
                      <tr>
                        <td colSpan={13} className="py-16 text-center text-slate-400">
                          Loading invoice items...
                        </td>
                      </tr>
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={13} className="py-24 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                              <ClipboardList className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-semibold">
                              No data available
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      items.map((row, idx) => (
                        <tr
                          key={`item-${idx}`}
                          className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"
                        >
                          <td className="py-2 px-3 text-center text-slate-500 font-mono">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3">
                            <div className="font-semibold text-[#0A0E1A] dark:text-white">
                              {row.productSku || "-"}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {row.lotNo || "-"}
                            </div>
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300">
                            {row.pfrNo || "-"}
                          </td>
                          <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                            {row.processName || "-"}
                          </td>
                          {editId ? (
                            <>
                              <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300">
                                {row.partyChallanNo || "-"}
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="text"
                                  value={row.hsnCode || ""}
                                  onChange={(e) =>
                                    handleUpdateItem(idx, "hsnCode", e.target.value)
                                  }
                                  className="h-8 w-20 px-2.5 font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                />
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="py-2 px-2">
                                <input
                                  type="text"
                                  value={row.hsnCode || ""}
                                  onChange={(e) =>
                                    handleUpdateItem(idx, "hsnCode", e.target.value)
                                  }
                                  className="h-8 w-20 px-2.5 font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                                />
                              </td>
                              <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300">
                                {row.partyChallanNo || "-"}
                              </td>
                            </>
                          )}
                          <td className="py-2 px-3 text-right tabular-nums">
                            <div className="font-bold text-[#0A0E1A] dark:text-white">
                              {Number(row.qty || 0)}
                            </div>
                            <div className="text-[9px] text-slate-400 font-semibold">
                              PCS
                            </div>
                          </td>
                          <td className="py-2 px-2 text-right">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={row.rate}
                              onChange={(e) =>
                                handleUpdateItem(
                                  idx,
                                  "rate",
                                  Number(e.target.value) || 0
                                )
                              }
                              className="h-8 w-20 px-2.5 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                            />
                          </td>
                          <td className="py-2 px-2 text-right">
                            <div className="h-8 px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] flex items-center justify-end font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                              ₹{" "}
                              {Number(
                                row.grossAmount ??
                                  (Number(row.qty) || 0) * (Number(row.rate) || 0)
                              ).toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums">
                            <div className="font-bold text-[#0A0E1A] dark:text-white">
                              {Number(row.shortQty || 0)}
                            </div>
                            <div className="text-[9px] text-slate-400 font-semibold">
                              PCS
                            </div>
                          </td>
                          <td className="py-2 px-2 text-right">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={row.shortQtyRate || 0}
                              onChange={(e) =>
                                handleUpdateItem(
                                  idx,
                                  "shortQtyRate",
                                  Number(e.target.value) || 0
                                )
                              }
                              className="h-8 w-20 px-2.5 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                            />
                          </td>
                          <td className="py-2 px-2 text-right">
                            <div className="h-8 px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] flex items-center justify-end font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                              ₹{" "}
                              {Number(row.deductAmount || 0).toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-right">
                            <div className="h-8 px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] flex items-center justify-end font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                              ₹{" "}
                              {Number(row.amount || 0).toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {/* Bottom-right Amount Summary inside Table Card */}
                <div className="bg-[#FEFAEE]/60 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] px-4 py-3 flex justify-end">
                  <div className="w-full min-w-0 max-w-xs space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0A0E1A] dark:text-white">
                        Gross Amount
                      </span>
                      <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                        ₹ {grossAmountTotal.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setAddLessModalOpen(true)}
                        className="font-semibold text-[#1677FF] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Add / Less Amount
                      </button>
                      <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                        ₹ {addLessAmount.toFixed(2)}
                      </span>
                    </div>

                    <div className="sm:hidden">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1677FF]">Round Off</span>
                        <input
                          type="number"
                          step="any"
                          value={roundOff}
                          onChange={(e) => setRoundOff(Number(e.target.value) || 0)}
                          className="h-8 w-16 shrink-0 px-2 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="whitespace-nowrap text-[10px] text-slate-500 dark:text-slate-400">Round Off Value.</span>
                        <span className="shrink-0 whitespace-nowrap font-mono font-bold text-[#0A0E1A] dark:text-white">
                          ₹ {roundOffValue.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="hidden sm:flex sm:items-center sm:justify-between sm:gap-2">
                      <span className="font-semibold text-[#1677FF]">Round Off</span>
                      <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-end">
                        <input
                          type="number"
                          step="any"
                          value={roundOff}
                          onChange={(e) => setRoundOff(Number(e.target.value) || 0)}
                          className="h-8 w-16 shrink-0 px-2 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D] sm:h-7"
                        />
                        <span className="whitespace-nowrap text-[10px] text-slate-500 dark:text-slate-400 sm:text-xs">
                          Round Off Value.
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-mono font-bold text-[#0A0E1A] dark:text-white">
                          ₹ {roundOffValue.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E7E0D2] dark:border-white/[0.08] pt-1.5 font-black text-sm">
                      <span className="text-[#0A0E1A] dark:text-white">
                        Net Amount
                      </span>
                      <span className="font-mono text-[#B88728] dark:text-[#E8C16D]">
                        ₹ {netAmount.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 4. Invoice Footer Fields */}
            <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm flex flex-wrap items-center gap-x-4 gap-y-3 min-w-0">
              <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:shrink-0">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  Broker Name
                </span>
                <ThemeSelectDropdown
                  value={brokerName}
                  onChange={setBrokerName}
                  options={brokerDropdownOptions}
                  placeholder="Select Agent / Broker"
                  searchable
                  searchPlaceholder="Search broker..."
                  usePortal
                  className="w-full min-w-0 sm:w-56"
                  buttonClassName="w-full justify-between h-10 px-3.5 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>

              <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-1">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  Remarks
                </span>
                <textarea
                  rows={1}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter any remarks or notes here."
                  className="h-10 min-h-10 w-full min-w-0 flex-1 resize-none px-3.5 py-2 text-xs leading-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                />
              </div>

              <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:shrink-0">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  Prepared By
                </span>
                <input
                  type="text"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  className="h-10 w-full sm:w-52 px-3.5 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              <div className="flex w-full items-center justify-end gap-2 sm:ml-auto sm:w-auto sm:shrink-0">
                {editId && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl sm:rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 cursor-pointer"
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
            </section>
          </div>

          {/* 6. Backdrop + Slide-over Party Details & Pending Return Drawer */}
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
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Party Details
              </h2>
              <button
                type="button"
                onClick={() => setPartyDrawerOpen(false)}
                className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="min-w-0 px-3 sm:px-6 pb-5 space-y-4 overflow-y-auto custom-scrollbar flex-1 flex flex-col">
              <div className="min-w-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#121620] p-3 sm:p-4 space-y-3.5">
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    Select Master
                  </span>
                  <div className="flex min-w-0 items-center gap-2">
                    <ThemeSelectDropdown
                      value={partyId}
                      onChange={handlePartySelect}
                      options={partyDropdownOptions}
                      placeholder="Select..."
                      searchable
                      searchPlaceholder="Search master..."
                      usePortal
                      className="flex-1 min-w-0"
                      buttonClassName="w-full justify-between h-9 px-3 sm:px-4 text-xs font-semibold rounded-xl sm:rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setLedgerModalOpen(true)}
                      title="Add Master / Party"
                      className="w-9 h-9 rounded-xl sm:rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] cursor-pointer shrink-0"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex min-w-0 flex-col items-stretch gap-2.5 sm:flex-row sm:gap-3">
                  <div className="h-14 w-full sm:h-auto sm:w-20 rounded-xl sm:rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400 shrink-0">
                    <User className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>
                  <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="min-w-0 rounded-xl sm:rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-3 py-2">
                      <div className="text-[10px] text-slate-400">Name</div>
                      <div className="font-bold text-[#0A0E1A] dark:text-white break-words sm:truncate">
                        {partyName || "—"}
                      </div>
                    </div>
                    <div className="min-w-0 rounded-xl sm:rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-3 py-2">
                      <div className="text-[10px] text-slate-400">Mobile</div>
                      <div className="font-bold text-[#0A0E1A] dark:text-white break-words sm:truncate">
                        {partyMobile || "—"}
                      </div>
                    </div>
                    <div className="min-w-0 sm:col-span-2 rounded-xl sm:rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-3 py-2">
                      <div className="text-[10px] text-slate-400">Address</div>
                      <div className="font-semibold text-[#0A0E1A] dark:text-white break-words sm:line-clamp-2">
                        {partyAddress || "—"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="min-w-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#121620] p-3 sm:p-3.5 space-y-3 flex-1 flex flex-col">
                <div className="flex items-center justify-end gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={drawerSearch}
                      onChange={(e) => setDrawerSearch(e.target.value)}
                      placeholder="Global search..."
                      className="w-full h-8 pl-8 pr-3 text-xs rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-900 dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                  <div className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div className="min-w-0 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden flex-1">
                  <div className="max-h-60 overflow-auto overscroll-x-contain custom-scrollbar">
                    <table className="w-full min-w-[430px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FEFAEE] dark:bg-[#0F1626] border-b border-slate-200 dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] sticky top-0 z-10">
                          <th className="py-2 px-2.5 text-center w-10">No.</th>
                          <th className="py-2 px-2 w-10 text-center">
                            <input
                              type="checkbox"
                              checked={
                                visibleDrawerReturns.length > 0 &&
                                visibleDrawerReturns.every((r) =>
                                  selectedReturnIds.includes(r.id)
                                )
                              }
                              onChange={(e) => {
                                if (e.target.checked) {
                                  const ids = visibleDrawerReturns.map((r) => r.id);
                                  setSelectedReturnIds(ids);
                                  syncSelectedReturnItems(ids);
                                } else {
                                  setSelectedReturnIds([]);
                                  syncSelectedReturnItems([]);
                                }
                              }}
                              className="rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                            />
                          </th>
                          <th className="py-2 px-2.5">Product &amp; Lot.</th>
                          <th className="py-2 px-2.5">Return No.</th>
                          <th className="py-2 px-2.5 text-right">Qty.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {visibleDrawerReturns.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-10 text-center">
                              <div className="flex flex-col items-center justify-center gap-1.5 text-slate-400">
                                <ClipboardList className="w-6 h-6 text-[#B88728]/70 dark:text-[#E8C16D]/70" />
                                <span className="text-xs font-semibold">
                                  {partyId
                                    ? "No pending returns for this party"
                                    : "Select a party to view pending returns"}
                                </span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          visibleDrawerReturns.map((r, idx) => {
                            const checked = selectedReturnIds.includes(r.id);
                            return (
                              <tr
                                key={r.id}
                                onClick={() => handleToggleReturn(r)}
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
                                  <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[150px]">
                                    {r.productSku || "-"}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-400">
                                    {r.lotNo || "-"}
                                  </div>
                                </td>
                                <td className="py-2 px-2.5 font-mono text-slate-600 dark:text-slate-300">
                                  {r.pfrNo}
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                                  {r.returnQty}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setPartyDrawerOpen(false)}
                    className="inline-flex items-center gap-1.5 h-8 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>OK</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {addLessModalOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAddLessModalOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pre-finishing-add-less-title"
            className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#17191F] shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08]">
              <div>
                <h2 id="pre-finishing-add-less-title" className="text-base font-extrabold text-[#0A0E1A] dark:text-white">
                  Add &amp; Less
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Manage Add &amp; Less Amount
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddLessModalOpen(false)}
                aria-label="Close Add & Less"
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-[#0A0E1A] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="space-y-2 px-5 sm:px-6 py-4 text-xs">
              <div className="flex items-center justify-between py-1 font-bold text-[#0A0E1A] dark:text-white">
                <span>Gross Amount</span>
                <span className="font-mono">₹ {amountBeforeAddLess.toFixed(2)}</span>
              </div>

              <div className="grid grid-cols-[88px_minmax(88px,1fr)_minmax(130px,1fr)] items-center gap-3 py-1">
                <label htmlFor="pfiv-add-percent" className="font-semibold text-slate-700 dark:text-slate-300">Add %</label>
                <input id="pfiv-add-percent" type="number" min="0" step="0.01" value={addPercent} onChange={(e) => setAddPercent(Math.max(0, Number(e.target.value) || 0))} className="h-9 w-full max-w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#23252B] px-3 text-right font-mono text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                <div className="text-right font-semibold text-[#0A0E1A] dark:text-white">Add Amount. <span className="ml-2 font-mono">₹ {addLessBreakdown.addAmount.toFixed(2)}</span></div>
              </div>

              <div className="grid grid-cols-[88px_minmax(88px,1fr)_minmax(130px,1fr)] items-center gap-3 py-1">
                <label htmlFor="pfiv-less-percent" className="font-semibold text-slate-700 dark:text-slate-300">Less %</label>
                <input id="pfiv-less-percent" type="number" min="0" step="0.01" value={lessPercent} onChange={(e) => setLessPercent(Math.max(0, Number(e.target.value) || 0))} className="h-9 w-full max-w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#23252B] px-3 text-right font-mono text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                <div className="text-right font-semibold text-[#0A0E1A] dark:text-white">Less Amount. <span className="ml-2 font-mono">₹ {addLessBreakdown.lessAmount.toFixed(2)}</span></div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-100 dark:bg-white/[0.07] px-2.5 py-2 font-bold text-[#0A0E1A] dark:text-white">
                <span>Before GST Amount.</span><span className="font-mono">₹ {addLessBreakdown.beforeGstAmount.toFixed(2)}</span>
              </div>

              <div className="grid grid-cols-[88px_minmax(110px,1fr)_minmax(130px,1fr)] items-center gap-3 py-1">
                <label htmlFor="pfiv-gst-percent" className="font-semibold text-slate-700 dark:text-slate-300">GST %</label>
                <ThemeSelectDropdown
                  value={String(gstPercent)}
                  onChange={(value) => setGstPercent(Number(value) || 0)}
                  options={[0, 5, 12, 18, 28].map((rate) => ({
                    value: String(rate),
                    label: `${rate} %`,
                  }))}
                  placeholder="0 %"
                  usePortal
                  className="w-full max-w-28"
                  buttonClassName="h-9 w-full justify-between rounded-lg border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#23252B] px-3 text-xs text-[#0A0E1A] dark:text-white"
                />
                <div className="text-right font-semibold text-[#0A0E1A] dark:text-white">GST Amount. <span className="ml-2 font-mono">₹ {addLessBreakdown.gstAmount.toFixed(2)}</span></div>
              </div>

              <div className="flex items-center justify-between py-0.5 font-semibold text-slate-700 dark:text-slate-300"><span>SGST.</span><span className="font-mono">₹ {addLessBreakdown.sgstAmount.toFixed(2)}</span></div>
              <div className="flex items-center justify-between py-0.5 font-semibold text-slate-700 dark:text-slate-300"><span>CGST.</span><span className="font-mono">₹ {addLessBreakdown.cgstAmount.toFixed(2)}</span></div>
              <div className="flex items-center justify-between py-0.5 font-semibold text-slate-700 dark:text-slate-300"><span>IGST.</span><span className="font-mono">₹ {addLessBreakdown.igstAmount.toFixed(2)}</span></div>

              <div className="flex items-center justify-between rounded-lg bg-slate-100 dark:bg-white/[0.07] px-2.5 py-2 font-bold text-[#0A0E1A] dark:text-white">
                <span>After GST Amount.</span><span className="font-mono">₹ {addLessBreakdown.afterGstAmount.toFixed(2)}</span>
              </div>

              <div className="grid grid-cols-[88px_minmax(88px,1fr)_minmax(130px,1fr)] items-center gap-3 py-1">
                <label htmlFor="pfiv-tds-percent" className="font-semibold text-slate-700 dark:text-slate-300">TDS %</label>
                <input id="pfiv-tds-percent" type="number" min="0" step="0.01" value={tdsPercent} onChange={(e) => setTdsPercent(Math.max(0, Number(e.target.value) || 0))} className="h-9 w-full max-w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#23252B] px-3 text-right font-mono text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                <div className="text-right font-semibold text-[#0A0E1A] dark:text-white">TDS Amount. <span className="ml-2 font-mono">₹ {addLessBreakdown.tdsAmount.toFixed(2)}</span></div>
              </div>

              <div className="grid grid-cols-[88px_minmax(88px,1fr)_minmax(130px,1fr)] items-center gap-3 py-1">
                <label htmlFor="pfiv-tcs-percent" className="font-semibold text-slate-700 dark:text-slate-300">TCS %</label>
                <input id="pfiv-tcs-percent" type="number" min="0" step="0.01" value={tcsPercent} onChange={(e) => setTcsPercent(Math.max(0, Number(e.target.value) || 0))} className="h-9 w-full max-w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#23252B] px-3 text-right font-mono text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                <div className="text-right font-semibold text-[#0A0E1A] dark:text-white">TCS Amount. <span className="ml-2 font-mono">₹ {addLessBreakdown.tcsAmount.toFixed(2)}</span></div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-2 font-extrabold text-emerald-700 dark:text-emerald-400">
                <span>Add / Less Amount.</span><span className="font-mono">₹ {addLessBreakdown.adjustmentAmount.toFixed(2)}</span>
              </div>
            </div>

            <footer className="flex justify-end px-5 sm:px-6 pb-5">
              <button type="button" onClick={() => setAddLessModalOpen(false)} className="h-9 rounded-xl bg-[#E8C16D] px-5 text-xs font-bold text-[#0A0E1A] hover:bg-[#d4af5a]">Close</button>
            </footer>
          </section>
        </div>
      )}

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
        title="Delete Pre Finishing Invoice"
        itemLabel={pfivNo}
        loading={saving}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </DashboardLayout>
  );
}
