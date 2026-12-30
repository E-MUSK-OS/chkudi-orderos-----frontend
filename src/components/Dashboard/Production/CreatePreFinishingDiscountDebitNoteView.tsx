"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BadgePercent,
  Check,
  Eye,
  FileText,
  Megaphone,
  Plus,
  Save,
  Search,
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
import { CuttingPartyOption } from "./services/cuttingOrder.service";
import {
  PfddnInvoiceRef,
  PfddnItemRow,
  PfddnTaxation,
  preFinishingDiscountDebitNoteService,
} from "./services/preFinishingDiscountDebitNote.service";

const LIST_PATH =
  "/dashboard/production/in-house/pre-finishing/discount-debit-note";

const INVOICE_TYPE_OPTIONS = [
  { value: "Tax Invoice", label: "Tax Invoice" },
  { value: "Retail Invoice", label: "Retail Invoice" },
  { value: "URD Tax Invoice", label: "URD Tax Invoice" },
];

const GST_OPTIONS = [
  { value: "0", label: "0 %" },
  { value: "5", label: "5 %" },
  { value: "12", label: "12 %" },
  { value: "18", label: "18 %" },
  { value: "28", label: "28 %" },
];

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function fmtMoney(n: number): string {
  return `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export default function CreatePreFinishingDiscountDebitNoteView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [ddnNo, setDdnNo] = useState("PFDDN/2026-2027/1");
  const [ddnDate, setDdnDate] = useState(todayIso());
  const [invoiceType, setInvoiceType] = useState("Tax Invoice");
  const [invoiceId, setInvoiceId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [partyBillNo, setPartyBillNo] = useState("");

  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGst, setPartyGst] = useState("");
  const [partyStateCode, setPartyStateCode] = useState("");

  const [preparedBy, setPreparedBy] = useState("OrderOS User");
  const [remarks, setRemarks] = useState("");
  const [roundOff, setRoundOff] = useState(0);

  const [items, setItems] = useState<PfddnItemRow[]>([]);

  // Taxation modal state
  const [taxModalOpen, setTaxModalOpen] = useState(false);
  const [gstPercent, setGstPercent] = useState(0);
  const [gstType, setGstType] = useState<"intra" | "inter">("intra");
  const [tdsPercent, setTdsPercent] = useState(0);
  const [tcsPercent, setTcsPercent] = useState(0);

  // Party & Invoice Drawer
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(!editId);
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  // Meta
  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [invoices, setInvoices] = useState<PfddnInvoiceRef[]>([]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await preFinishingDiscountDebitNoteService.getAll();
      setParties(data.parties || []);
      setInvoices(data.invoices || []);
      setPreparedBy(data.preparedBy || "OrderOS User");

      if (editId) {
        const existing = (data.debitNotes || []).find((r) => r.id === editId);
        if (existing) {
          setDdnNo(existing.ddnNo);
          setDdnDate(
            existing.ddnDate
              ? String(existing.ddnDate).slice(0, 10)
              : todayIso()
          );
          setInvoiceType(existing.invoiceType || "Tax Invoice");
          setInvoiceId(existing.invoiceId || "");
          setInvoiceNo(existing.invoiceNo || "");
          setPartyBillNo(existing.partyBillNo || "");
          setPartyId(existing.partyId || "");
          setPartyName(existing.partyName || "");
          setPartyMobile(existing.partyMobile || "");
          setPartyAddress(existing.partyAddress || "");
          setPartyGst(existing.partyGst || "");
          setPartyStateCode(existing.partyStateCode || "");
          setPreparedBy(existing.preparedBy || data.preparedBy || "OrderOS User");
          setRemarks(existing.remarks || "");
          setRoundOff(Number(existing.roundOff || 0));
          setItems(Array.isArray(existing.items) ? existing.items : []);
          const tx = existing.taxation || {};
          setGstPercent(Number(tx.gstPercent || 0));
          setGstType(tx.gstType === "inter" ? "inter" : "intra");
          setTdsPercent(Number(tx.tdsPercent || 0));
          setTcsPercent(Number(tx.tcsPercent || 0));
        } else {
          toast.error("Discount Debit Note not found.");
        }
      } else {
        setDdnNo(data.nextDdnNo || "PFDDN/2026-2027/1");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load form data"
      );
    } finally {
      setLoading(false);
    }
  }, [editId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const partyOptions = useMemo(
    () => [
      { value: "", label: "Select..." },
      ...parties.map((p) => ({ value: p.id, label: p.partyName })),
    ],
    [parties]
  );

  const handleSelectParty = (selectedId: string) => {
    setPartyId(selectedId);
    const found = parties.find((p) => p.id === selectedId);
    if (!found) {
      setPartyName("");
      setPartyMobile("");
      setPartyAddress("");
      setPartyGst("");
      setPartyStateCode("");
      return;
    }
    setPartyName(found.partyName || "");
    setPartyMobile(found.mobile || "");
    setPartyAddress(found.address || "");
    const gst = found.gstin || "";
    setPartyGst(gst);
    setPartyStateCode(gst.length >= 2 && /^\d{2}/.test(gst) ? gst.slice(0, 2) : "");
  };

  const partyInvoices = useMemo(() => {
    if (!partyId && !partyName.trim()) return [];
    const q = invoiceSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (partyId && inv.partyId && inv.partyId !== partyId) return false;
      if (
        partyId &&
        !inv.partyId &&
        partyName &&
        inv.partyName.toLowerCase() !== partyName.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        inv.invoiceNo.toLowerCase().includes(q) ||
        inv.partyBillNo.toLowerCase().includes(q)
      );
    });
  }, [invoices, partyId, partyName, invoiceSearch]);

  const handlePickInvoice = (inv: PfddnInvoiceRef) => {
    if (invoiceId === inv.id) {
      setInvoiceId("");
      setInvoiceNo("");
      setPartyBillNo("");
      setItems([]);
      return;
    }
    setInvoiceId(inv.id);
    setInvoiceNo(inv.invoiceNo || "");
    setPartyBillNo(inv.partyBillNo || "");
    if (inv.invoiceType) setInvoiceType(inv.invoiceType);
    const mapped: PfddnItemRow[] = (inv.items || []).map((it) => {
      const invQty = Number(it.qty || 0);
      const invRate = Number(it.rate || 0);
      const invAmount = round2(Number(it.amount ?? invQty * invRate));
      return {
        lotNo: it.lotNo || "",
        productSku: it.productSku || "",
        returnNo: it.pfrNo || "",
        processName: it.processName || "",
        partyChallanNo: it.partyChallanNo || "",
        hsnCode: it.hsnCode || "",
        invQty,
        invRate,
        invAmount,
        dnQty: invQty,
        dnPerPct: 0,
        dnRate: 0,
        dnAmount: 0,
      };
    });
    setItems(mapped);
  };

  const updateItemDiscount = (
    idx: number,
    field: "dnQty" | "dnPerPct" | "dnRate" | "dnAmount",
    raw: number
  ) => {
    const val = Math.max(0, Number.isFinite(raw) ? raw : 0);
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, [field]: val };
        if (field === "dnPerPct") {
          const calcRate = round2((row.invRate * val) / 100);
          next.dnRate = calcRate;
          next.dnAmount = round2(next.dnQty * calcRate);
        } else if (field === "dnRate" || field === "dnQty") {
          next.dnAmount = round2(next.dnQty * next.dnRate);
        }
        return next;
      })
    );
  };

  const grossAmount = useMemo(
    () => round2(items.reduce((s, it) => s + Number(it.dnAmount || 0), 0)),
    [items]
  );

  const taxationComputed: PfddnTaxation = useMemo(() => {
    const gstAmount = round2((grossAmount * gstPercent) / 100);
    const sgstAmount = gstType === "intra" ? round2(gstAmount / 2) : 0;
    const cgstAmount = gstType === "intra" ? round2(gstAmount / 2) : 0;
    const igstAmount = gstType === "inter" ? gstAmount : 0;
    const afterGst = round2(grossAmount + gstAmount);
    const tdsAmount = round2((afterGst * tdsPercent) / 100);
    const tcsAmount = round2((afterGst * tcsPercent) / 100);
    const taxAmount = round2(gstAmount - tdsAmount + tcsAmount);
    return {
      gstPercent,
      gstType,
      gstAmount,
      sgstAmount,
      cgstAmount,
      igstAmount,
      tdsPercent,
      tdsAmount,
      tcsPercent,
      tcsAmount,
      taxAmount,
    };
  }, [grossAmount, gstPercent, gstType, tdsPercent, tcsPercent]);

  const netAmount = useMemo(
    () => round2(grossAmount + taxationComputed.taxAmount + Number(roundOff || 0)),
    [grossAmount, taxationComputed.taxAmount, roundOff]
  );

  const handleSave = async () => {
    if (!partyName.trim()) {
      toast.error("Please select a party.");
      setPartyDrawerOpen(true);
      return;
    }
    if (items.length === 0) {
      toast.error("Please select an invoice from the Party Details drawer.");
      setPartyDrawerOpen(true);
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ddnNo,
        ddnDate,
        invoiceType,
        invoiceId,
        invoiceNo,
        partyBillNo,
        partyId,
        partyName,
        partyMobile,
        partyAddress,
        partyGst,
        partyStateCode,
        preparedBy,
        remarks,
        taxAmount: taxationComputed.taxAmount,
        roundOff: Number(roundOff || 0),
        items,
        taxation: taxationComputed,
      };
      if (isEdit && editId) {
        await preFinishingDiscountDebitNoteService.update(editId, payload);
        toast.success(`Discount Debit Note ${ddnNo} updated.`);
      } else {
        await preFinishingDiscountDebitNoteService.create(payload);
        toast.success(`Discount Debit Note ${ddnNo} created.`);
      }
      router.push(LIST_PATH);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!isEdit || !editId) return;
    try {
      setSaving(true);
      await preFinishingDiscountDebitNoteService.remove(editId);
      toast.success(`Discount Debit Note ${ddnNo} deleted.`);
      router.push(LIST_PATH);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout fitViewport title="Discount Debit Note [ Pre Finishing ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Top Header */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <BadgePercent className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Discount Debit Note [ Pre Finishing ]
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage Pre Finishing discount debit note
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
              <button
                type="button"
                onClick={() => router.push(LIST_PATH)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to List</span>
              </button>

              <div className="h-9 px-3.5 rounded-full border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-xs flex items-center select-all">
                {ddnNo}
              </div>

              <div className="w-36 sm:w-40">
                <DatePicker
                  allowInput
                  value={ddnDate}
                  onChange={(_, str) => setDdnDate(str || todayIso())}
                  placeholder="YYYY-MM-DD"
                  dateFormat="yyyy-MM-dd"
                  className="w-full"
                  buttonClassName="h-9 px-3 rounded-full text-xs font-semibold border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Sub-header Bar */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  Invoice Type
                </span>
                <ThemeSelectDropdown
                  value={invoiceType}
                  onChange={setInvoiceType}
                  options={INVOICE_TYPE_OPTIONS}
                  disabled={isEdit}
                  usePortal
                  className="w-40"
                  buttonClassName="h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  Invoice No
                </span>
                <input
                  type="text"
                  disabled
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                  placeholder="Invoice No"
                  className="h-9 w-36 px-3.5 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D] disabled:opacity-70 disabled:cursor-not-allowed"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  Party Bill No
                </span>
                <input
                  type="text"
                  disabled
                  value={partyBillNo}
                  onChange={(e) => setPartyBillNo(e.target.value)}
                  placeholder="Party Bill No"
                  className="h-9 w-36 px-3.5 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D] disabled:opacity-70 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => setPartyDrawerOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{partyName || "Select Party"}</span>
              </button>

              <div className="h-9 min-w-[44px] px-2.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center">
                {partyStateCode || "—"}
              </div>
              <span className="text-slate-400 text-xs">-</span>
              <div className="h-9 min-w-[120px] px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-mono text-slate-700 dark:text-slate-200 flex items-center justify-center">
                {partyGst || "Not Available GST"}
              </div>
            </div>
          </div>
        </section>

        {/* Main Workspace + Slide-over Party Details & Invoice Drawer */}
        <div className="relative flex-1 min-h-0 flex flex-col min-w-0 w-full overflow-hidden">
          <section className="flex-1 min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col">
            <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
              <table className="w-full text-left border-collapse min-w-[1120px] text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                    <th colSpan={5} className="py-2 px-3 text-center border-r border-[#F5E6BE] dark:border-white/[0.08]">
                      Product Details.
                    </th>
                    <th colSpan={3} className="py-2 px-3 text-center border-r border-[#F5E6BE] dark:border-white/[0.08]">
                      Invoice Details.
                    </th>
                    <th colSpan={4} className="py-2 px-3 text-center">
                      Discount Details.
                    </th>
                  </tr>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="py-2.5 px-3 w-10">No.</th>
                    <th className="py-2.5 px-3">Product SKU & Lot.</th>
                    <th className="py-2.5 px-3">Return No & Process.</th>
                    <th className="py-2.5 px-3">Party Challan No.</th>
                    <th className="py-2.5 px-3 border-r border-[#F5E6BE] dark:border-white/[0.08]">
                      HSN Code.
                    </th>
                    <th className="py-2.5 px-3 text-right">Qty.</th>
                    <th className="py-2.5 px-3 text-right">Rate.</th>
                    <th className="py-2.5 px-3 text-right border-r border-[#F5E6BE] dark:border-white/[0.08]">
                      Amount.
                    </th>
                    <th className="py-2.5 px-3 text-right">Qty.</th>
                    <th className="py-2.5 px-3 text-right">Per. %</th>
                    <th className="py-2.5 px-3 text-right">Rate.</th>
                    <th className="py-2.5 px-3 text-right">Amount.</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {loading ? (
                    <tr>
                      <td colSpan={12} className="py-16 text-center text-slate-400">
                        Loading...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-16 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                            <FileText className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-semibold">No data available</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    items.map((row, idx) => (
                      <tr
                        key={`${row.lotNo}-${row.returnNo}-${idx}`}
                        className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-[#0A0E1A] dark:text-white">
                            {row.productSku || "-"}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {row.lotNo || "-"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-mono text-[#0A0E1A] dark:text-slate-200">
                            {row.returnNo || "-"}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.processName || "-"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                          {row.partyChallanNo || "-"}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 border-r border-[#E7E0D2]/60 dark:border-white/[0.06]">
                          {row.hsnCode || "-"}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {row.invQty.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {fmtMoney(row.invRate)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums border-r border-[#E7E0D2]/60 dark:border-white/[0.06]">
                          {fmtMoney(row.invAmount)}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={row.dnQty}
                            onChange={(e) =>
                              updateItemDiscount(idx, "dnQty", Number(e.target.value))
                            }
                            className="h-8 w-20 px-2 text-right rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-mono outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={row.dnPerPct}
                            onChange={(e) =>
                              updateItemDiscount(idx, "dnPerPct", Number(e.target.value))
                            }
                            className="h-8 w-16 px-2 text-right rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-mono outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={row.dnRate}
                            onChange={(e) =>
                              updateItemDiscount(idx, "dnRate", Number(e.target.value))
                            }
                            className="h-8 w-20 px-2 text-right rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-mono outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={row.dnAmount}
                            onChange={(e) =>
                              updateItemDiscount(idx, "dnAmount", Number(e.target.value))
                            }
                            className="h-8 w-24 px-2 text-right rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-mono font-bold outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Notice + Summary Totals */}
            <div className="border-t border-[#E7E0D2] dark:border-white/[0.08] px-4 py-3 flex flex-col lg:flex-row lg:items-end justify-between gap-4 bg-[#FAF8F4]/50 dark:bg-[#080B11]/60">
              <div className="flex items-center gap-2 text-[11px] font-bold text-rose-500 dark:text-rose-400">
                <Megaphone className="w-4 h-4 shrink-0" />
                <span>
                  IN CASE RETURNING PRODUCT, INSTEAD OF CREATING DISCOUNT DEBIT NOTE, CREATE SALES CHALLAN AND INVOICE
                </span>
              </div>

              <div className="w-full lg:w-72 space-y-1.5 text-xs ml-auto">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Gross Amount
                  </span>
                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                    {fmtMoney(grossAmount)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setTaxModalOpen(true)}
                    className="font-bold text-[#B88728] dark:text-[#E8C16D] hover:underline cursor-pointer"
                  >
                    Taxation
                  </button>
                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                    {fmtMoney(taxationComputed.taxAmount)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#B88728] dark:text-[#E8C16D]">
                    Round Off
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.01"
                      value={roundOff}
                      onChange={(e) => setRoundOff(Number(e.target.value || 0))}
                      className="h-7 w-16 px-2 text-right rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] font-mono text-xs outline-none focus:border-[#E8C16D]"
                    />
                    <span className="text-[11px] text-slate-400">
                      Round Off Value. {fmtMoney(Number(roundOff || 0))}
                    </span>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between text-sm font-black">
                  <span className="text-[#0A0E1A] dark:text-white">Net Amount</span>
                  <span className="font-mono text-[#B88728] dark:text-[#E8C16D]">
                    {fmtMoney(netAmount)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Slide-over Party Details & Invoice Drawer */}
          <div
            className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/10 dark:bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
              partyDrawerOpen
                ? "opacity-100 pointer-events-auto"
                : "opacity-0 pointer-events-none"
            }`}
            onClick={() => setPartyDrawerOpen(false)}
          />
          <aside
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0B0E14] border border-[#E7E0D2] dark:border-white/[0.08] shadow-2xl flex flex-col overflow-hidden transition-all duration-200 ${
              partyDrawerOpen
                ? "translate-x-0 pointer-events-auto opacity-100"
                : "translate-x-full pointer-events-none opacity-0"
            }`}
          >
            <header className="px-5 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between">
              <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                Party Details &amp; Invoice
              </h2>
              <button
                type="button"
                onClick={() => setPartyDrawerOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar">
              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#0F131C] p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    Select Party
                  </span>
                  <ThemeSelectDropdown
                    value={partyId}
                    onChange={handleSelectParty}
                    options={partyOptions}
                    placeholder="Select..."
                    searchable
                    searchPlaceholder="Search party..."
                    usePortal
                    className="flex-1 min-w-0"
                    buttonClassName="w-full justify-between h-9 px-3 text-xs font-semibold rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setLedgerModalOpen(true)}
                    title="Add Party"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#B88728] dark:text-[#E8C16D] hover:border-[#E8C16D] cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-stretch gap-2.5">
                  <div className="w-20 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-400 shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                  <div className="grid flex-1 min-w-0 grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-2">
                      <div className="text-[10px] text-slate-400">Name</div>
                      <div className="font-bold truncate text-[#0A0E1A] dark:text-white">
                        {partyName || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-2">
                      <div className="text-[10px] text-slate-400">Mobile</div>
                      <div className="font-bold truncate text-[#0A0E1A] dark:text-white">
                        {partyMobile || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-2">
                      <div className="text-[10px] text-slate-400">Address</div>
                      <div className="font-semibold line-clamp-2 text-[#0A0E1A] dark:text-white">
                        {partyAddress || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-2">
                      <div className="text-[10px] text-slate-400">GST</div>
                      <div className="font-mono font-bold truncate text-[#0A0E1A] dark:text-white">
                        {partyGst || "—"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#0F131C] p-3.5 space-y-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    placeholder="Search invoice..."
                    className="h-9 w-full pl-8 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0B0E14] outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0E14] overflow-hidden max-h-[300px] overflow-y-auto custom-scrollbar">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                      <tr>
                        <th className="py-2 px-2.5 w-8">No.</th>
                        <th className="py-2 px-2 w-8" />
                        <th className="py-2 px-2.5">Invoice No.</th>
                        <th className="py-2 px-2.5">Date.</th>
                        <th className="py-2 px-2.5 text-right">Qty.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {partyInvoices.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-slate-400">
                            No pending orders
                          </td>
                        </tr>
                      ) : (
                        partyInvoices.map((inv, idx) => {
                          const selected = invoiceId === inv.id;
                          return (
                            <tr
                              key={inv.id}
                              onClick={() => handlePickInvoice(inv)}
                              className={`cursor-pointer transition-colors ${
                                selected
                                  ? "bg-[#FFF9EC] dark:bg-[#1A160E]"
                                  : "hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                              }`}
                            >
                              <td className="py-2 px-2.5 text-slate-500">{idx + 1}</td>
                              <td className="py-2 px-2">
                                <span
                                  className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
                                    selected
                                      ? "border-[#B88728] bg-[#E8C16D] text-[#0A0E1A]"
                                      : "border-slate-300 dark:border-slate-600"
                                  }`}
                                >
                                  {selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                </span>
                              </td>
                              <td className="py-2 px-2.5 font-mono font-semibold text-[#0A0E1A] dark:text-white">
                                {inv.invoiceNo}
                              </td>
                              <td className="py-2 px-2.5 text-slate-500">
                                {fmtDate(inv.invoiceDate)}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono font-semibold">
                                {Number(inv.totalQty || 0).toFixed(2)}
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

            <footer className="px-5 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex justify-end">
              <button
                type="button"
                onClick={() => setPartyDrawerOpen(false)}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>OK</span>
              </button>
            </footer>
          </aside>
        </div>

        {/* Footer Bar */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                Remarks
              </span>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter any remarks or notes here."
                className="h-9 w-full px-3.5 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 ml-auto">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  Prepared By
                </span>
                <input
                  type="text"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  className="h-9 w-40 px-3.5 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>
              {isEdit && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDelete()}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
              <button
                type="button"
                disabled={saving || loading}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? "Saving..." : isEdit ? "Update" : "Save"}</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Taxation Modal */}
      {taxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl">
            <div className="px-5 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                  Taxation
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage Taxation Percentage and Amount
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTaxModalOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  Gross Amount
                </span>
                <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                  {fmtMoney(grossAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#FAF8F4] dark:bg-white/[0.05] px-3 py-2 font-bold">
                <span>Before GST Amount.</span>
                <span className="font-mono">{fmtMoney(grossAmount)}</span>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-300 w-16">
                    GST %
                  </span>
                  <ThemeSelectDropdown
                    value={String(gstPercent)}
                    onChange={(v) => setGstPercent(Number(v || 0))}
                    options={GST_OPTIONS}
                    usePortal
                    className="w-24"
                    buttonClassName="h-8 w-full justify-between rounded-lg border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-2.5 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">GST Amount.</span>
                  <span className="font-mono font-bold">
                    {fmtMoney(taxationComputed.gstAmount)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500">SGST.</span>
                <span className="font-mono">{fmtMoney(taxationComputed.sgstAmount)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">CGST.</span>
                <span className="font-mono">{fmtMoney(taxationComputed.cgstAmount)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">IGST.</span>
                <span className="font-mono">{fmtMoney(taxationComputed.igstAmount)}</span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#FAF8F4] dark:bg-white/[0.05] px-3 py-2 font-bold">
                <span>After GST Amount.</span>
                <span className="font-mono">
                  {fmtMoney(grossAmount + taxationComputed.gstAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-300 w-16">
                    TDS %
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={tdsPercent}
                    onChange={(e) => setTdsPercent(Number(e.target.value || 0))}
                    className="h-8 w-20 px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] font-mono text-xs outline-none focus:border-[#E8C16D]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">TDS Amount.</span>
                  <span className="font-mono font-bold">
                    {fmtMoney(taxationComputed.tdsAmount)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-300 w-16">
                    TCS %
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={tcsPercent}
                    onChange={(e) => setTcsPercent(Number(e.target.value || 0))}
                    className="h-8 w-20 px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] font-mono text-xs outline-none focus:border-[#E8C16D]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">TCS Amount.</span>
                  <span className="font-mono font-bold">
                    {fmtMoney(taxationComputed.tcsAmount)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2.5 font-bold text-emerald-600 dark:text-emerald-400">
                <span>Tax Amount.</span>
                <span className="font-mono">{fmtMoney(taxationComputed.taxAmount)}</span>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex justify-end">
              <button
                type="button"
                onClick={() => setTaxModalOpen(false)}
                className="h-9 px-5 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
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
            gstin: newParty.gstin || "",
            address: [
              newParty.addressLine1,
              newParty.addressLine2,
              newParty.city,
              newParty.state,
            ]
              .filter(Boolean)
              .join(", "),
          };
          setParties((prev) => [...prev, formatted]);
          setPartyId(formatted.id);
          setPartyName(formatted.partyName);
          setPartyMobile(formatted.mobile || "");
          setPartyAddress(formatted.address || "");
          const gst = formatted.gstin || "";
          setPartyGst(gst);
          setPartyStateCode(
            gst.length >= 2 && /^\d{2}/.test(gst) ? gst.slice(0, 2) : ""
          );
          setLedgerModalOpen(false);
        }}
      />
    </DashboardLayout>
  );
}
