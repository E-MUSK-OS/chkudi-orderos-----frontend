"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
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
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import CircleSelectButton from "@/components/ui/CircleSelectButton";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import { CuttingPartyOption } from "./services/cuttingOrder.service";
import { StitchingReturnRecord } from "./services/stitchingReturn.service";
import {
  SaveStitchingInvoicePayload,
  SivItemRow,
  SivLotEntry,
  stitchingInvoiceService,
} from "./services/stitchingInvoice.service";

const LIST_PATH = "/dashboard/production/in-house/stitching/invoice";
const INVOICE_TYPE_OPTIONS = [
  { value: "Tax Invoice", label: "Tax Invoice" },
  { value: "URD Tax Invoice", label: "URD Tax Invoice" },
  { value: "Bill of Supply", label: "Bill of Supply" },
  { value: "Job Work", label: "Job Work" },
];

const BROKER_OPTIONS = [
  { value: "", label: "Select Agent / Broker" },
  { value: "Direct", label: "Direct" },
];

const todayIso = () => new Date().toISOString().slice(0, 10);

function fmtMoney(val?: number | null): string {
  return `₹ ${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function CreateStitchingInvoiceView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id") || searchParams.get("edit");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [sivNo, setSivNo] = useState("");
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

  const [addLessAmount, setAddLessAmount] = useState<number>(0);
  const [roundOff, setRoundOff] = useState<number>(0);
  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("");

  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [stitchingReturns, setStitchingReturns] = useState<StitchingReturnRecord[]>([]);
  const [existingInvoices, setExistingInvoices] = useState<any[]>([]);

  const [selectedReturnIds, setSelectedReturnIds] = useState<string[]>([]);
  const [draftReturnIds, setDraftReturnIds] = useState<string[]>([]);
  const [items, setItems] = useState<SivItemRow[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stitchingInvoiceService.getAll();
      setParties(Array.isArray(res.parties) ? res.parties : []);
      setStitchingReturns(
        Array.isArray(res.stitchingReturns) ? res.stitchingReturns : []
      );
      setExistingInvoices(Array.isArray(res.invoices) ? res.invoices : []);
      setPreparedBy(res.preparedBy || "");

      if (editId) {
        const rec = (res.invoices || []).find((inv) => inv.id === editId);
        if (rec) {
          setSivNo(rec.sivNo || res.nextSivNo);
          setInvoiceDate(
            rec.invoiceDate ? String(rec.invoiceDate).slice(0, 10) : todayIso()
          );
          setDueDays(rec.dueDays ? String(rec.dueDays) : "");
          setDueDate(rec.dueDate ? String(rec.dueDate).slice(0, 10) : "");
          setPartyBillNo(rec.partyBillNo || "");
          setInvoiceType(rec.invoiceType || "");
          setBrokerName(rec.brokerName || "");
          setPartyId(rec.partyId || "");
          setPartyName(rec.partyName || "");
          setPartyMobile(rec.partyMobile || "");
          setPartyAddress(rec.partyAddress || "");
          setPartyGstin(rec.partyGstin || "");
          setAddLessAmount(Number(rec.addLessAmount || 0));
          setRoundOff(Number(rec.roundOff || 0));
          setRemarks(rec.remarks || "");
          setPreparedBy(rec.preparedBy || res.preparedBy || "");
          const rIds = Array.isArray(rec.returnIds) ? rec.returnIds : [];
          setSelectedReturnIds(rIds);
          setDraftReturnIds(rIds);
          setItems(Array.isArray(rec.items) ? rec.items : []);
        } else {
          setSivNo(res.nextSivNo || "SPIV/2026-2027/1");
        }
      } else {
        setSivNo(res.nextSivNo || "SPIV/2026-2027/1");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Stitching Invoice data");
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

  const invoicedReturnIds = useMemo(() => {
    const set = new Set<string>();
    for (const inv of existingInvoices) {
      if (editId && inv.id === editId) continue;
      for (const id of inv.returnIds || []) set.add(String(id));
    }
    return set;
  }, [existingInvoices, editId]);

  const partyOptions = useMemo(
    () =>
      parties
        .map((p) => ({
          value: String(p.id),
          label: String(p.partyName || "").trim(),
        }))
        .filter((o) => o.label),
    [parties]
  );

  const handlePartySelect = (selectedId: string) => {
    const found = parties.find((p) => String(p.id) === String(selectedId));
    setPartyId(selectedId);
    setPartyName(found?.partyName || "");
    setPartyMobile(found?.mobile || "");
    setPartyAddress(found?.address || "");
    setPartyGstin(found?.gstin || "");
    if (!editId) {
      setDraftReturnIds([]);
      setSelectedReturnIds([]);
      setItems([]);
    }
  };

  // Pending Stitching Returns strictly for the selected Party
  const partyPendingReturns = useMemo(() => {
    if (!partyId && !partyName) return [];
    return stitchingReturns.filter((r) => {
      if (invoicedReturnIds.has(String(r.id))) return false;
      if (partyId && r.partyId && String(r.partyId) !== String(partyId)) return false;
      if (
        partyName &&
        r.partyName &&
        r.partyName.trim().toLowerCase() !== partyName.trim().toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }, [stitchingReturns, invoicedReturnIds, partyId, partyName]);

  const visibleReturns = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return partyPendingReturns;
    return partyPendingReturns.filter(
      (r) =>
        (r.sprNo || "").toLowerCase().includes(q) ||
        (r.lotNo || "").toLowerCase().includes(q) ||
        (r.productSku || "").toLowerCase().includes(q)
    );
  }, [partyPendingReturns, drawerSearch]);

  const handleConfirmReturns = () => {
    setSelectedReturnIds(draftReturnIds);
    const chosen = partyPendingReturns.filter((r) => draftReturnIds.includes(r.id));
    const nextItems: SivItemRow[] = chosen.map((ret) => {
      const existing = items.find((it) => it.returnId === ret.id);
      if (existing) return existing;
      const rate = Number(ret.processRate || 0);
      const qty = Number(ret.returnQty || 0);
      const gross = qty * rate;
      const shortQty = Number(ret.shortQty || 0);
      return {
        returnId: ret.id,
        sprNo: ret.sprNo,
        partyChallanNo: ret.partyChallanNo || "",
        lotNo: ret.lotNo || "",
        productSku: ret.productSku || "",
        processName: ret.processName || "Stitching",
        hsnCode: "",
        qty,
        rate,
        grossAmount: gross,
        shortQty,
        shortQtyRate: 0,
        deductAmount: 0,
        taxPct: 0,
        amount: gross,
      };
    });
    setItems(nextItems);
    setDrawerOpen(false);
  };

  const updateItem = (idx: number, patch: Partial<SivItemRow>) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const next = { ...it, ...patch };
        const qty = Number(next.qty || 0);
        const rate = Number(next.rate || 0);
        const gross = qty * rate;
        const deduct = Number(next.shortQty || 0) * Number(next.shortQtyRate || 0);
        const amount = Math.max(0, gross - deduct);
        next.grossAmount = gross;
        next.deductAmount = deduct;
        next.amount = amount;
        return next;
      })
    );
  };

  const summary = useMemo(() => {
    const qty = items.reduce((s, it) => s + (Number(it.qty) || 0), 0);
    const grossAmount = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);
    const deductAmount = items.reduce((s, it) => s + (Number(it.deductAmount) || 0), 0);
    const netAmount = grossAmount + Number(addLessAmount || 0) + Number(roundOff || 0);
    return { qty, grossAmount, deductAmount, netAmount };
  }, [items, addLessAmount, roundOff]);

  const handleSave = async () => {
    if (!partyId && !partyName) {
      toast.error("Please select a Party.");
      setDrawerOpen(true);
      return;
    }
    if (items.length === 0) {
      toast.error("Please select at least one Pending Return and click OK.");
      setDrawerOpen(true);
      return;
    }

    setSaving(true);
    try {
      const lots: SivLotEntry[] = items.map((it) => ({
        lotNo: it.lotNo,
        productSku: it.productSku,
        sprNo: it.sprNo,
        partyChallanNo: it.partyChallanNo,
        qty: it.qty,
      }));
      const challans = Array.from(
        new Set(items.map((it) => it.partyChallanNo || "").filter(Boolean))
      );

      const payload: SaveStitchingInvoicePayload = {
        sivNo: sivNo || undefined,
        invoiceDate,
        dueDays: Number(dueDays) || 0,
        dueDate: dueDate || null,
        partyBillNo,
        invoiceType: invoiceType || "Tax Invoice",
        brokerName,
        partyId: partyId || null,
        partyName: partyName || null,
        partyMobile: partyMobile || null,
        partyAddress: partyAddress || null,
        partyGstin: partyGstin || null,
        lots,
        partyChallanNos: challans,
        returnIds: selectedReturnIds,
        items,
        qty: summary.qty,
        grossAmount: summary.grossAmount,
        deductAmount: summary.deductAmount,
        addLessAmount,
        roundOff,
        roundOffValue: roundOff,
        subTotal: summary.grossAmount,
        taxAmount: 0,
        additionalExpense: 0,
        netAmount: summary.netAmount,
        paidAmount: 0,
        remarks,
        preparedBy,
      };

      if (editId) {
        await stitchingInvoiceService.update(editId, payload);
        toast.success("Stitching Invoice updated.");
      } else {
        await stitchingInvoiceService.create(payload);
        toast.success("Stitching Invoice saved.");
      }
      router.push(LIST_PATH);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Stitching Invoice");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editId) return;
    setDeleting(true);
    try {
      await stitchingInvoiceService.remove(editId);
      toast.success("Stitching Invoice deleted.");
      router.push(LIST_PATH);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Stitching Invoice");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout fitViewport title="Invoice [ Stitching ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Header */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0A0E1A] dark:text-white">
              Invoice [ Stitching ]
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => router.push(LIST_PATH)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] px-3.5 h-9 text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition-all cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to List</span>
            </button>
            <div className="h-9 px-3.5 rounded-xl border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-xs flex items-center justify-center whitespace-nowrap select-all">
              {sivNo || "SPIV/2026-2027/1"}
            </div>
            <div className="w-36">
              <DatePicker
                allowInput
                value={invoiceDate}
                onChange={(_, str) => setInvoiceDate(str || todayIso())}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-full"
                buttonClassName="h-9 px-3 rounded-xl text-xs font-semibold border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11]"
              />
            </div>
          </div>
        </section>

        {/* Sub-header Bar */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-300 whitespace-nowrap">
                Invoice Type
              </span>
              <div className="w-44">
                <ThemeSelectDropdown
                  value={invoiceType}
                  onChange={setInvoiceType}
                  options={INVOICE_TYPE_OPTIONS}
                  placeholder="Select Invoice Type"
                  usePortal
                  className="w-full"
                  buttonClassName="w-full justify-between h-9 px-3 rounded-xl text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11]"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-300 whitespace-nowrap">
                Party Bill No
              </span>
              <input
                type="text"
                value={partyBillNo}
                onChange={(e) => setPartyBillNo(e.target.value)}
                placeholder="Party Bill No"
                className="h-9 w-40 px-3 rounded-xl text-xs border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{partyName || "Select Party"}</span>
            </button>

            <input
              type="text"
              value={dueDays}
              onChange={(e) => {
                const days = e.target.value;
                setDueDays(days);
                const dNum = parseInt(days, 10);
                if (Number.isFinite(dNum) && dNum >= 0 && invoiceDate) {
                  const dt = new Date(invoiceDate);
                  dt.setDate(dt.getDate() + dNum);
                  setDueDate(dt.toISOString().slice(0, 10));
                }
              }}
              className="h-9 w-14 px-2.5 rounded-xl text-xs text-center border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
            />
            <span className="text-slate-400 text-xs">-</span>
            <input
              type="text"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="h-9 w-40 px-3 rounded-xl text-xs border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
            />
          </div>
        </section>

        {/* Main Workspace + Slide-out Drawer */}
        <div
          className="relative flex-1 min-h-0 min-w-0 w-full overflow-hidden"
        >
          <section className="h-full min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse min-w-[1050px]">
                <thead>
                  <tr className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="py-2.5 px-3 w-10">No.</th>
                    <th className="py-2.5 px-3">Product SKU &amp; Lot.</th>
                    <th className="py-2.5 px-3">Return No.</th>
                    <th className="py-2.5 px-3">Party Challan No.</th>
                    <th className="py-2.5 px-3">HSN Code.</th>
                    <th className="py-2.5 px-3 text-right">Received Qty.</th>
                    <th className="py-2.5 px-3 text-right">Process Rate.</th>
                    <th className="py-2.5 px-3 text-right">Gross Amount</th>
                    <th className="py-2.5 px-3 text-right">Short Qty.</th>
                    <th className="py-2.5 px-3 text-right">
                      <span className="inline-flex items-center gap-1">
                        Short Qty Rate.
                        <Info className="w-3 h-3 opacity-70" />
                      </span>
                    </th>
                    <th className="py-2.5 px-3 text-right">Deduct Amount</th>
                    <th className="py-2.5 px-3 text-right">Amount.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                  {loading ? (
                    <tr>
                      <td colSpan={12} className="py-16 text-center text-slate-400">
                        Loading...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-20 text-center">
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
                    items.map((it, idx) => (
                      <tr key={`${it.returnId || it.lotNo}-${idx}`}>
                        <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-[#0A0E1A] dark:text-white">
                            {it.productSku || "—"}
                          </div>
                          <div className="text-[11px] text-slate-400">{it.lotNo}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold">
                          {it.sprNo || "—"}
                        </td>
                        <td className="py-2.5 px-3">{it.partyChallanNo || "—"}</td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={it.hsnCode || ""}
                            onChange={(e) =>
                              updateItem(idx, { hsnCode: e.target.value })
                            }
                            className="w-24 px-2.5 py-1 rounded-xl text-xs border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">
                          {it.qty} Pcs
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            value={it.rate}
                            onChange={(e) =>
                              updateItem(idx, { rate: Number(e.target.value) || 0 })
                            }
                            className="w-20 px-2.5 py-1 rounded-xl text-right text-xs border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {fmtMoney(it.grossAmount)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {it.shortQty || 0} Pcs
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            value={it.shortQtyRate || 0}
                            onChange={(e) =>
                              updateItem(idx, {
                                shortQtyRate: Number(e.target.value) || 0,
                              })
                            }
                            className="w-20 px-2.5 py-1 rounded-xl text-right text-xs border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {fmtMoney(it.deductAmount)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {fmtMoney(it.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom-right Totals Summary */}
            <div className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/60 px-4 py-3 flex justify-end">
              <div className="w-full max-w-xs space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0A0E1A] dark:text-white">
                    Gross Amount
                  </span>
                  <span className="font-mono font-bold">{fmtMoney(summary.grossAmount)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    Add / Less Amount
                  </span>
                  <input
                    type="number"
                    value={addLessAmount}
                    onChange={(e) => setAddLessAmount(Number(e.target.value) || 0)}
                    className="w-24 px-2 py-0.5 rounded-lg text-right font-mono border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] outline-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    Round Off
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={roundOff}
                      onChange={(e) => setRoundOff(Number(e.target.value) || 0)}
                      className="w-16 px-2 py-0.5 rounded-lg text-right font-mono border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] outline-none"
                    />
                    <span className="text-[11px] text-slate-400">
                      Round Off Value. {fmtMoney(roundOff)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#E7E0D2]/70 dark:border-white/[0.08]">
                  <span className="font-bold text-[#0A0E1A] dark:text-white">
                    Net Amount
                  </span>
                  <span className="font-mono font-extrabold text-[#B88728] dark:text-[#E8C16D]">
                    {fmtMoney(summary.netAmount)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Drawer Backdrop */}
          <div
            onClick={() => setDrawerOpen(false)}
            className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/10 dark:bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
              drawerOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
          />

          {/* Right Slide-Over Drawer: Party Details & Pending Return */}
          <div
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-white/[0.08] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out overflow-hidden ${
              drawerOpen ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Party Details &amp; Pending Return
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
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    Select Party
                  </span>
                  <ThemeSelectDropdown
                    value={partyId}
                    onChange={handlePartySelect}
                    options={partyOptions}
                    placeholder="Select..."
                    searchable
                    searchPlaceholder="Search party..."
                    usePortal
                    className="flex-1 min-w-0"
                    buttonClassName="w-full justify-between h-8 px-3 text-xs font-semibold rounded-xl border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setLedgerModalOpen(true)}
                    className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] cursor-pointer shrink-0"
                    title="Add Party"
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
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Address</div>
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {partyAddress || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">GST</div>
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {partyGstin || "—"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3 space-y-2.5">
                <div className="flex items-center gap-2">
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
                  <button
                    type="button"
                    onClick={() => setDrawerSearch("")}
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
                          <th className="py-2 px-2 w-8" />
                          <th className="py-2 px-2.5">Product &amp; Lot.</th>
                          <th className="py-2 px-2.5">Return No.</th>
                          <th className="py-2 px-2.5 text-right">Qty.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {visibleReturns.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-10 text-center">
                              <div className="flex flex-col items-center gap-2 text-slate-400">
                                <div className="w-9 h-9 rounded-full bg-[#E8C16D]/15 text-[#E8C16D] flex items-center justify-center">
                                  <ClipboardList className="w-4 h-4" />
                                </div>
                                <span className="text-xs font-medium">
                                  Challan Not found
                                </span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          visibleReturns.map((ret, idx) => (
                            <tr
                              key={ret.id}
                              onClick={() =>
                                setDraftReturnIds((prev) =>
                                  prev.includes(ret.id)
                                    ? prev.filter((x) => x !== ret.id)
                                    : [...prev, ret.id]
                                )
                              }
                              className="cursor-pointer hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.03]"
                            >
                              <td className="py-2 px-2.5 text-slate-500">{idx + 1}</td>
                              <td className="py-2 px-2 text-center">
                                <CircleSelectButton
                                  checked={draftReturnIds.includes(ret.id)}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDraftReturnIds((prev) =>
                                      prev.includes(ret.id)
                                        ? prev.filter((x) => x !== ret.id)
                                        : [...prev, ret.id]
                                    );
                                  }}
                                />
                              </td>
                              <td className="py-2 px-2.5">
                                <div className="font-semibold text-slate-900 dark:text-white">
                                  {ret.lotNo}
                                </div>
                                {ret.productSku && (
                                  <div className="text-[10px] text-slate-400">
                                    SKU. {ret.productSku}
                                  </div>
                                )}
                              </td>
                              <td className="py-2 px-2.5 font-mono">
                                {ret.sprNo}
                              </td>
                              <td className="py-2 px-2.5 text-right font-semibold">
                                <div>{ret.returnQty}</div>
                                <div className="text-[9px] text-slate-400">PCS</div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleConfirmReturns}
                    className="inline-flex items-center gap-1 h-8 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#dfb558] text-xs font-bold text-[#0A0E1A] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>OK</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-300 whitespace-nowrap">
              Broker Name
            </span>
            <div className="w-48">
              <ThemeSelectDropdown
                value={brokerName}
                onChange={setBrokerName}
                options={BROKER_OPTIONS}
                placeholder="Select Agent / Broker"
                usePortal
                className="w-full"
                buttonClassName="w-full justify-between h-9 px-3 rounded-xl text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11]"
              />
            </div>
          </div>

          <div className="flex min-w-[220px] flex-1 items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-300 whitespace-nowrap">
              Remarks
            </span>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter any remarks or notes here."
              className="h-9 min-w-0 flex-1 px-3 rounded-xl text-xs border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-500">Prepared By</span>
            <span className="h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] inline-flex items-center font-semibold min-w-[120px]">
              {preparedBy || "—"}
            </span>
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
