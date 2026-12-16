"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  Eye,
  Plus,
  Receipt,
  Save,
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
import {
  millProcessInvoiceService,
  type MPIItemRow,
  type MPIPartyOption,
  type MPIReturnOption,
  type MPITaxBreakdown,
} from "./services/millProcessInvoice.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const cellInput =
  "h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";

const INVOICE_TYPE_OPTIONS = [
  { value: "Tax Invoice", label: "Tax Invoice" },
  { value: "Bill of Supply", label: "Bill of Supply" },
  { value: "Other", label: "Other" },
];

const GST_PERCENT_OPTIONS = [
  { value: "0", label: "0 %" },
  { value: "5", label: "5 %" },
  { value: "12", label: "12 %" },
  { value: "18", label: "18 %" },
  { value: "28", label: "28 %" },
];

const PROCESS_OPTIONS = [
  { value: "Mill Process", label: "Mill Process" },
  { value: "Dyeing", label: "Dyeing" },
  { value: "Printing", label: "Printing" },
  { value: "Bleaching", label: "Bleaching" },
  { value: "Washing", label: "Washing" },
  { value: "Finishing", label: "Finishing" },
];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

function toNum(v: string | number | undefined | null): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function fmtMoney(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function makeEmptyItem(): MPIItemRow {
  return {
    id: `mpi-item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    returnId: null,
    mprNo: "",
    designMaterial: "",
    materialName: "",
    processName: "Mill Process",
    hsnCode: "",
    partyChallanNo: "",
    qty: 0,
    processRate: 0,
    amt: 0,
    unit: "Mtr",
  };
}

export default function CreateMillProcessInvoiceView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || "";
  const generateFromId = searchParams.get("generateFrom") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [invoiceNo, setInvoiceNo] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(todayIso());
  const [invoiceType, setInvoiceType] = useState("Tax Invoice");
  const [partyBillNo, setPartyBillNo] = useState("");

  const [parties, setParties] = useState<MPIPartyOption[]>([]);
  const [returns, setReturns] = useState<MPIReturnOption[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGst, setPartyGst] = useState("");

  const [selectedReturnIds, setSelectedReturnIds] = useState<string[]>([]);
  const [items, setItems] = useState<MPIItemRow[]>([]);

  const [addLessAmount, setAddLessAmount] = useState(0);
  const [addLessModalOpen, setAddLessModalOpen] = useState(false);
  const [addPercent, setAddPercent] = useState(0);
  const [lessPercent, setLessPercent] = useState(0);
  const [gstPercent, setGstPercent] = useState(0);
  const [tdsPercent, setTdsPercent] = useState(0);
  const [tcsPercent, setTcsPercent] = useState(0);
  const [roundOff, setRoundOff] = useState(0);

  const [brokerName, setBrokerName] = useState("");
  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("");

  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const importReturnRows = useCallback((rets: MPIReturnOption[]): MPIItemRow[] => {
    const out: MPIItemRow[] = [];
    for (const ret of rets) {
      for (const [idx, it] of (ret.items || []).entries()) {
        const qty = toNum(it.retQty);
        const rate = toNum(it.processRate);
        out.push({
          id: `mpi-item-${ret.id}-${idx}-${Date.now()}`,
          returnId: ret.id,
          mprNo: ret.mprNo,
          designMaterial: it.designMaterial || "",
          materialName: it.materialName || "",
          processName: it.processName || "Mill Process",
          hsnCode: "",
          partyChallanNo: ret.partyChallanNo || "",
          qty,
          processRate: rate,
          amt: Number((qty * rate).toFixed(2)),
          unit: it.unit || "Mtr",
        });
      }
    }
    return out;
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await millProcessInvoiceService.getAll();
      setParties(data.parties || []);
      setReturns(data.returns || []);

      if (editId) {
        const existing = (data.records || []).find((r) => r.id === editId);
        if (!existing) {
          toast.error("Mill Process Invoice not found.");
          router.push("/dashboard/production/out-side/mill-process/invoice");
          return;
        }
        setInvoiceNo(existing.invoiceNo);
        setInvoiceDate(
          existing.invoiceDate
            ? new Date(existing.invoiceDate).toISOString().slice(0, 10)
            : todayIso()
        );
        setInvoiceType(existing.invoiceType || "Tax Invoice");
        setPartyBillNo(existing.partyBillNo || "");
        setSelectedPartyId(existing.partyId || "");
        setPartyName(existing.partyName || "");
        setPartyMobile(existing.partyMobile || "");
        setPartyAddress(existing.partyAddress || "");
        setPartyGst(existing.partyGst || "");
        setItems(Array.isArray(existing.items) ? existing.items : []);
        setAddLessAmount(Number(existing.addLessAmount || 0));
        if (existing.taxBreakdown) {
          setAddPercent(Number(existing.taxBreakdown.addPercent || 0));
          setLessPercent(Number(existing.taxBreakdown.lessPercent || 0));
          setGstPercent(Number(existing.taxBreakdown.gstPercent || 0));
          setTdsPercent(Number(existing.taxBreakdown.tdsPercent || 0));
          setTcsPercent(Number(existing.taxBreakdown.tcsPercent || 0));
        }
        setRoundOff(Number(existing.roundOff || 0));
        setBrokerName(existing.brokerName || "");
        setRemarks(existing.remarks || "");
        setPreparedBy(existing.preparedBy || data.preparedBy || "");
      } else {
        setInvoiceNo(data.nextInvoiceNo || "MPI/2026-2027/1");
        setPreparedBy(data.preparedBy || "");

        if (generateFromId) {
          const ret = (data.returns || []).find((r) => r.id === generateFromId);
          if (ret) {
            setSelectedPartyId(ret.partyId || "");
            setPartyName(ret.partyName || "");
            setPartyMobile(ret.partyMobile || "");
            setPartyAddress(ret.partyAddress || "");
            setPartyGst(ret.partyGst || "");
            setSelectedReturnIds([ret.id]);
            setItems(importReturnRows([ret]));
          }
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load form data.");
    } finally {
      setLoading(false);
    }
  }, [editId, generateFromId, importReturnRows, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load form data on mount.
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (loading || isEdit || generateFromId) return;
    const frame = window.requestAnimationFrame(() => {
      setPartyDrawerOpen(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loading, isEdit, generateFromId]);

  const partyOptions = useMemo(
    () => parties.map((p) => ({ value: p.id, label: p.partyName })),
    [parties]
  );

  const brokerOptions = useMemo(
    () => parties.map((p) => ({ value: p.partyName, label: p.partyName })),
    [parties]
  );

  const partyReturns = useMemo(() => {
    if (!selectedPartyId && !partyName) return [];
    return returns.filter(
      (r) =>
        (selectedPartyId && r.partyId === selectedPartyId) ||
        (partyName &&
          String(r.partyName || "").toLowerCase() === partyName.toLowerCase())
    );
  }, [returns, selectedPartyId, partyName]);

  const handleSelectParty = (id: string) => {
    setSelectedPartyId(id);
    setSelectedReturnIds([]);
    const found = parties.find((p) => p.id === id);
    if (found) {
      setPartyName(found.partyName);
      setPartyMobile(found.mobile || "");
      setPartyAddress(found.address || "");
      setPartyGst(found.gst || "");
    } else {
      setPartyName("");
      setPartyMobile("");
      setPartyAddress("");
      setPartyGst("");
    }
  };

  const handlePartyCreated = (newParty: Party) => {
    const opt: MPIPartyOption = {
      id: newParty.id || `party-${Date.now()}`,
      partyName: newParty.partyName || "",
      mobile: newParty.phone || "",
      gst: newParty.gstin || "",
      address: [
        newParty.addressLine1,
        newParty.addressLine2,
        newParty.city,
        newParty.state,
      ]
        .filter(Boolean)
        .join(", "),
    };
    setParties((prev) => [opt, ...prev]);
    setSelectedPartyId(opt.id);
    setPartyName(opt.partyName);
    setPartyMobile(opt.mobile);
    setPartyAddress(opt.address);
    setPartyGst(opt.gst);
    setLedgerModalOpen(false);
    toast.success("Party added.");
  };

  const confirmSelectedReturns = () => {
    const chosen = partyReturns.filter((r) => selectedReturnIds.includes(r.id));
    if (!chosen.length) {
      setPartyDrawerOpen(false);
      return;
    }
    const imported = importReturnRows(chosen);
    setItems(imported);
    setPartyDrawerOpen(false);
    toast.success(`Loaded ${chosen.length} return(s) into invoice.`);
  };

  const updateItem = <K extends keyof MPIItemRow>(
    id: string,
    key: K,
    value: MPIItemRow[K]
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, [key]: value };
        if (key === "qty" || key === "processRate") {
          next.amt = Number((toNum(next.qty) * toNum(next.processRate)).toFixed(2));
        }
        return next;
      })
    );
  };

  const grossAmount = useMemo(
    () => items.reduce((s, it) => s + Number(it.amt || 0), 0),
    [items]
  );

  const taxBreakdown: MPITaxBreakdown = useMemo(() => {
    const addAmount = Number(((grossAmount * addPercent) / 100).toFixed(2));
    const lessAmount = Number(((grossAmount * lessPercent) / 100).toFixed(2));
    const beforeGstAmount = Number((grossAmount + addAmount - lessAmount).toFixed(2));
    const gstAmount = Number(((beforeGstAmount * gstPercent) / 100).toFixed(2));
    const isInterState =
      partyGst.trim().length >= 2 && !partyGst.trim().startsWith("24");
    const sgstAmount = isInterState ? 0 : Number((gstAmount / 2).toFixed(2));
    const cgstAmount = isInterState ? 0 : Number((gstAmount / 2).toFixed(2));
    const igstAmount = isInterState ? gstAmount : 0;
    const afterGstAmount = Number((beforeGstAmount + gstAmount).toFixed(2));
    const tdsAmount = Number(((beforeGstAmount * tdsPercent) / 100).toFixed(2));
    const tcsAmount = Number(((afterGstAmount * tcsPercent) / 100).toFixed(2));
    return {
      addPercent,
      addAmount,
      lessPercent,
      lessAmount,
      beforeGstAmount,
      gstPercent,
      gstAmount,
      sgstAmount,
      cgstAmount,
      igstAmount,
      afterGstAmount,
      tdsPercent,
      tdsAmount,
      tcsPercent,
      tcsAmount,
    };
  }, [grossAmount, addPercent, lessPercent, gstPercent, tdsPercent, tcsPercent, partyGst]);

  const computedAddLess = Number(
    (
      taxBreakdown.addAmount -
      taxBreakdown.lessAmount +
      taxBreakdown.gstAmount -
      taxBreakdown.tdsAmount +
      taxBreakdown.tcsAmount
    ).toFixed(2)
  );

  const effectiveAddLess =
    addPercent || lessPercent || gstPercent || tdsPercent || tcsPercent
      ? computedAddLess
      : addLessAmount;

  const preRound = grossAmount + Number(effectiveAddLess || 0) + Number(roundOff || 0);
  const netAmount = Math.max(0, Math.round(preRound));
  const roundOffValue = netAmount - (grossAmount + Number(effectiveAddLess || 0));

  const handleSave = async () => {
    if (!partyName.trim()) {
      toast.error("Select a party before saving.");
      setPartyDrawerOpen(true);
      return;
    }
    if (!items.length) {
      toast.error("Add at least one invoice item before saving.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        invoiceNo,
        invoiceDate,
        invoiceType,
        partyBillNo,
        partyId: selectedPartyId || null,
        partyName,
        partyMobile,
        partyAddress,
        partyGst,
        items,
        addLessAmount: effectiveAddLess,
        taxBreakdown,
        roundOff,
        brokerName,
        remarks,
        preparedBy,
      };
      if (isEdit) {
        await millProcessInvoiceService.update(editId, payload);
        toast.success("Mill Process Invoice updated.");
      } else {
        await millProcessInvoiceService.create(payload);
        toast.success("Mill Process Invoice saved.");
      }
      router.push("/dashboard/production/out-side/mill-process/invoice");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save invoice.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Invoice [ Mill Process ]">
      <div className="min-h-[calc(100vh-116px)] flex flex-col gap-3 pb-2">
        {/* Header Card */}
        <div
          className={`${panel} px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {isEdit ? "Edit " : ""}Invoice [ Mill Process ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Mill Process invoice
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/out-side/mill-process/invoice")
              }
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-[#F4D37C]/30 bg-[#FAF8F3] dark:bg-[#1A160D] text-xs font-semibold text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to List
            </button>
            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-bold text-slate-800 dark:text-[#F4D37C]">
              {invoiceNo || "MPI/2026-2027/0"}
            </span>
            <div className="w-40">
              <DatePicker
                allowInput
                value={invoiceDate}
                onChange={(_, str) => setInvoiceDate(str || todayIso())}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Sub-header Bar */}
        <div
          className={`${panel} px-4 py-2.5 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap">Invoice Type</span>
              <div className="w-40">
                <ThemeSelectDropdown
                  value={invoiceType}
                  onChange={setInvoiceType}
                  options={INVOICE_TYPE_OPTIONS}
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2">
              <span className="whitespace-nowrap">Party Bill No</span>
              <input
                type="text"
                value={partyBillNo}
                onChange={(e) => setPartyBillNo(e.target.value)}
                placeholder="Party Bill No"
                className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPartyDrawerOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{partyName || "Select Party"}</span>
            </button>

            <span
              title="State Code"
              className="inline-flex h-9 min-w-[44px] items-center justify-center rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3 text-xs font-bold text-slate-800 dark:text-white"
            >
              {/^\d{2}/.test(partyGst.trim()) ? partyGst.trim().slice(0, 2) : "—"}
            </span>
            <span className="text-slate-500">-</span>
            <span className="inline-flex h-9 items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3.5 text-xs italic text-slate-500 dark:text-slate-300">
              {partyGst || "Not Available GST"}
            </span>
          </div>
        </div>

        {loading ? (
          <div className={`${panel} py-16 text-center text-xs text-slate-500`}>
            Loading form data...
          </div>
        ) : (
          <div className="relative overflow-x-clip flex-1 flex flex-col gap-3">
            {/* Main Items Card */}
            <div className={`${panel} overflow-hidden flex-1 flex flex-col`}>
              <div className="overflow-x-auto flex-1">
                <table className="w-full min-w-[1040px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#8C6D1F] dark:text-[#F4D37C] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-left w-10">No.</th>
                      <th className="py-2.5 px-2.5 text-left w-48">Design Material.</th>
                      <th className="py-2.5 px-2.5 text-left w-44">Material Name.</th>
                      <th className="py-2.5 px-2.5 text-left w-36">Process Name.</th>
                      <th className="py-2.5 px-2.5 text-left w-28">HSN Code.</th>
                      <th className="py-2.5 px-2.5 text-left w-36">Party Challan No.</th>
                      <th className="py-2.5 px-2.5 text-right w-24">Qty.</th>
                      <th className="py-2.5 px-2.5 text-right w-28">Process Rate.</th>
                      <th className="py-2.5 px-2.5 text-right w-28">Amt.</th>
                      <th className="py-2.5 px-2 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-16 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500">
                            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                              <ClipboardList className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-medium">No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      items.map((row, idx) => (
                        <tr key={row.id}>
                          <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.designMaterial}
                              onChange={(e) =>
                                updateItem(row.id, "designMaterial", e.target.value)
                              }
                              placeholder="Design Material"
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.materialName}
                              onChange={(e) =>
                                updateItem(row.id, "materialName", e.target.value)
                              }
                              placeholder="Material Name"
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <ThemeSelectDropdown
                              value={row.processName}
                              onChange={(val) => updateItem(row.id, "processName", val)}
                              options={PROCESS_OPTIONS}
                              usePortal
                              className="w-full"
                              buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.hsnCode}
                              onChange={(e) => updateItem(row.id, "hsnCode", e.target.value)}
                              placeholder="HSN"
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.partyChallanNo}
                              onChange={(e) =>
                                updateItem(row.id, "partyChallanNo", e.target.value)
                              }
                              placeholder="Challan No"
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.qty ?? 0}
                              onFocus={(e) => {
                                if (e.currentTarget.value === "0") e.currentTarget.select();
                              }}
                              onChange={(e) =>
                                updateItem(
                                  row.id,
                                  "qty",
                                  toNum(e.target.value.replace(/^0+(?=\d)/, ""))
                                )
                              }
                              className={`${cellInput} text-right font-bold`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.processRate ?? 0}
                              onFocus={(e) => {
                                if (e.currentTarget.value === "0") e.currentTarget.select();
                              }}
                              onChange={(e) =>
                                updateItem(
                                  row.id,
                                  "processRate",
                                  toNum(e.target.value.replace(/^0+(?=\d)/, ""))
                                )
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="py-2 px-3 text-right font-bold tabular-nums whitespace-nowrap">
                            ₹ {fmtMoney(row.amt)}
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setItems((prev) => prev.filter((r) => r.id !== row.id))
                              }
                              className="w-7 h-7 rounded-lg text-rose-500 hover:bg-rose-500/10 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary inside Card */}
              <div className="border-t border-[#E7E0D2] dark:border-white/[0.08] px-4 py-3 flex flex-wrap items-end justify-between gap-4 bg-[#FAF8F3]/60 dark:bg-[#0B0F1A]/60">
                <button
                  type="button"
                  onClick={() => setItems((prev) => [...prev, makeEmptyItem()])}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-[#F4D37C]/50 bg-[#F4D37C]/15 text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] text-xs font-semibold transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>

                <div className="w-full sm:w-80 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Gross Amount
                    </span>
                    <span className="font-bold tabular-nums">
                      ₹ {fmtMoney(grossAmount)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setAddLessModalOpen(true)}
                      className="font-semibold text-[#8C6D1F] dark:text-[#F4D37C] hover:underline cursor-pointer"
                    >
                      Add / Less Amount
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddLessModalOpen(true)}
                      className="font-semibold tabular-nums cursor-pointer hover:underline"
                    >
                      ₹ {fmtMoney(effectiveAddLess)}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#8C6D1F] dark:text-[#F4D37C]">
                      Round Off
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={roundOff ?? 0}
                        onFocus={(e) => {
                          if (e.currentTarget.value === "0") e.currentTarget.select();
                        }}
                        onChange={(e) => setRoundOff(Number(e.target.value) || 0)}
                        className="h-7 w-16 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-2.5 text-right text-xs font-semibold"
                      />
                      <span className="text-[11px] text-slate-500">Round Off Value.</span>
                      <span className="font-semibold tabular-nums">
                        ₹ {fmtMoney(roundOffValue)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E7E0D2] dark:border-white/[0.08] pt-1.5">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Net Amount
                    </span>
                    <span className="font-extrabold text-sm text-slate-900 dark:text-[#F4D37C] tabular-nums">
                      ₹ {fmtMoney(netAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Bar */}
            <div
              className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
            >
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span className="whitespace-nowrap">Broker Name</span>
                  <div className="w-44">
                    <ThemeSelectDropdown
                      value={brokerName}
                      onChange={setBrokerName}
                      options={brokerOptions}
                      placeholder="Select Agent / Broker"
                      searchable
                      usePortal
                      className="w-full"
                      buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 flex-1 min-w-[220px]">
                  Remarks
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Enter any remarks or notes here."
                    className="h-9 w-full max-w-md rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Prepared By
                  <input
                    type="text"
                    value={preparedBy}
                    onChange={(e) => setPreparedBy(e.target.value)}
                    className="h-9 w-36 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-5 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : isEdit ? "Update" : "Save"}
              </button>
            </div>

            {/* Inline Slide-over Party Details & Pending Return Drawer */}
            <div
              className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/20 backdrop-blur-sm transition-opacity duration-300 dark:bg-black/60 ${
                partyDrawerOpen
                  ? "opacity-100 pointer-events-auto"
                  : "opacity-0 pointer-events-none"
              }`}
              onMouseDown={() => setPartyDrawerOpen(false)}
            />
            <aside
              className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-in-out overflow-hidden dark:border-white/[0.08] dark:bg-[#0B0E14] ${
                partyDrawerOpen
                  ? "translate-x-0 pointer-events-auto"
                  : "translate-x-full pointer-events-none"
              }`}
            >
              <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0 border-b border-[#E7E0D2]/60 dark:border-white/[0.06]">
                <h2 className="text-sm sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">
                  Party Details &amp; Pending Return
                </h2>
                <button
                  type="button"
                  onClick={() => setPartyDrawerOpen(false)}
                  aria-label="Close party details"
                  className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.06] dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="px-3 sm:px-6 py-4 space-y-4 overflow-y-auto custom-scrollbar flex-1">
                <div className="rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] p-3.5 sm:p-4 space-y-3.5 dark:border-white/[0.08] dark:bg-[#121620]">
                  <div className="flex items-center gap-2.5">
                    <span className="whitespace-nowrap text-xs font-bold text-[#0A0E1A] dark:text-white">
                      Select Party
                    </span>
                    <ThemeSelectDropdown
                      value={selectedPartyId}
                      onChange={handleSelectParty}
                      options={partyOptions}
                      placeholder="Select..."
                      searchable
                      searchPlaceholder="Search party..."
                      usePortal
                      className="flex-1 min-w-0"
                      buttonClassName="h-9 sm:h-10 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setLedgerModalOpen(true)}
                      title="Add Party"
                      className="grid h-9 w-9 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-xl border border-[#E7E0D2] bg-white text-[#B88728] hover:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-[#E8C16D] cursor-pointer"
                    >
                      <UserPlus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-stretch gap-2.5">
                    <div className="grid min-h-[92px] w-20 shrink-0 place-items-center rounded-xl border border-[#E7E0D2] bg-white text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11]">
                      <User className="h-6 w-6" />
                    </div>
                    <div className="grid flex-1 min-w-0 grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                        <span className="text-[10px] text-slate-400">Name</span>
                        <p className="truncate font-bold mt-0.5">{partyName || "—"}</p>
                      </div>
                      <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                        <span className="text-[10px] text-slate-400">Mobile</span>
                        <p className="truncate font-bold mt-0.5">{partyMobile || "—"}</p>
                      </div>
                      <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                        <span className="text-[10px] text-slate-400">Address</span>
                        <p className="line-clamp-2 font-semibold mt-0.5">
                          {partyAddress || "—"}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                        <span className="text-[10px] text-slate-400">GST</span>
                        <p className="truncate font-semibold mt-0.5">{partyGst || "—"}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pending Returns Table */}
                <div className="rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] dark:border-white/[0.08] dark:bg-[#121620] overflow-hidden">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase text-[#8C6D1F] dark:text-[#F4D37C]">
                        <th className="py-2.5 px-3 text-left w-10">No.</th>
                        <th className="py-2.5 px-2 text-center w-10" />
                        <th className="py-2.5 px-2 text-left">Return No.</th>
                        <th className="py-2.5 px-2 text-left">Date.</th>
                        <th className="py-2.5 px-3 text-right">Qty.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                      {partyReturns.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center">
                            <div className="flex flex-col items-center gap-2 text-slate-500">
                              <div className="w-10 h-10 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                                <ClipboardList className="w-4 h-4" />
                              </div>
                              <span className="text-xs font-medium">No pending orders</span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        partyReturns.map((ret, idx) => (
                          <tr key={ret.id}>
                            <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                            <td className="py-2.5 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={selectedReturnIds.includes(ret.id)}
                                onChange={() =>
                                  setSelectedReturnIds((prev) =>
                                    prev.includes(ret.id)
                                      ? prev.filter((id) => id !== ret.id)
                                      : [...prev, ret.id]
                                  )
                                }
                                className="rounded border-slate-300 dark:border-white/20 accent-[#E8C16D]"
                              />
                            </td>
                            <td className="py-2.5 px-2 font-bold text-slate-900 dark:text-white">
                              {ret.mprNo}
                            </td>
                            <td className="py-2.5 px-2">{fmtDate(ret.returnDate)}</td>
                            <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                              {fmtMoney(ret.returnQty)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  <div className="p-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex justify-end">
                    <button
                      type="button"
                      onClick={confirmSelectedReturns}
                      className="inline-flex items-center gap-1.5 h-8 px-4 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold cursor-pointer"
                    >
                      + OK
                    </button>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>

      {addLessModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Add &amp; Less
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage Add &amp; Less Amount
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddLessAmount(computedAddLess);
                  setAddLessModalOpen(false);
                }}
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                <span>Gross Amount</span>
                <span className="tabular-nums">₹ {fmtMoney(grossAmount)}</span>
              </div>

              <div className="grid grid-cols-[100px_1fr_auto] items-center gap-3">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Add %
                </span>
                <input
                  type="number"
                  min={0}
                  value={addPercent ?? 0}
                  onFocus={(e) => {
                    if (e.currentTarget.value === "0") e.currentTarget.select();
                  }}
                  onChange={(e) =>
                    setAddPercent(toNum(e.target.value.replace(/^0+(?=\d)/, "")))
                  }
                  className="h-8 w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 text-right font-semibold outline-none focus:border-[#E8C16D]"
                />
                <span className="font-semibold tabular-nums">
                  <span className="text-slate-500 mr-2">Add Amount.</span>₹{" "}
                  {fmtMoney(taxBreakdown.addAmount)}
                </span>
              </div>

              <div className="grid grid-cols-[100px_1fr_auto] items-center gap-3">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Less %
                </span>
                <input
                  type="number"
                  min={0}
                  value={lessPercent ?? 0}
                  onFocus={(e) => {
                    if (e.currentTarget.value === "0") e.currentTarget.select();
                  }}
                  onChange={(e) =>
                    setLessPercent(toNum(e.target.value.replace(/^0+(?=\d)/, "")))
                  }
                  className="h-8 w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 text-right font-semibold outline-none focus:border-[#E8C16D]"
                />
                <span className="font-semibold tabular-nums">
                  <span className="text-slate-500 mr-2">Less Amount.</span>₹{" "}
                  {fmtMoney(taxBreakdown.lessAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3.5 py-2 font-bold text-slate-900 dark:text-white">
                <span>Before GST Amount.</span>
                <span className="tabular-nums">
                  ₹ {fmtMoney(taxBreakdown.beforeGstAmount)}
                </span>
              </div>

              <div className="grid grid-cols-[100px_1fr_auto] items-center gap-3">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  GST %
                </span>
                <div className="w-24">
                  <ThemeSelectDropdown
                    value={String(gstPercent)}
                    onChange={(val) => setGstPercent(Number(val) || 0)}
                    options={GST_PERCENT_OPTIONS}
                    usePortal
                    className="w-full"
                    buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-[#FAF8F3] px-2.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </div>
                <span className="font-semibold tabular-nums">
                  <span className="text-slate-500 mr-2">GST Amount.</span>₹{" "}
                  {fmtMoney(taxBreakdown.gstAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span className="font-semibold">SGST.</span>
                <span className="font-semibold tabular-nums">
                  ₹ {fmtMoney(taxBreakdown.sgstAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span className="font-semibold">CGST.</span>
                <span className="font-semibold tabular-nums">
                  ₹ {fmtMoney(taxBreakdown.cgstAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span className="font-semibold">IGST.</span>
                <span className="font-semibold tabular-nums">
                  ₹ {fmtMoney(taxBreakdown.igstAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3.5 py-2 font-bold text-slate-900 dark:text-white">
                <span>After GST Amount.</span>
                <span className="tabular-nums">
                  ₹ {fmtMoney(taxBreakdown.afterGstAmount)}
                </span>
              </div>

              <div className="grid grid-cols-[100px_1fr_auto] items-center gap-3">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  TDS %
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={tdsPercent ?? 0}
                  onFocus={(e) => {
                    if (e.currentTarget.value === "0") e.currentTarget.select();
                  }}
                  onChange={(e) =>
                    setTdsPercent(toNum(e.target.value.replace(/^0+(?=\d)/, "")))
                  }
                  className="h-8 w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 text-right font-semibold outline-none focus:border-[#E8C16D]"
                />
                <span className="font-semibold tabular-nums">
                  <span className="text-slate-500 mr-2">TDS Amount.</span>₹{" "}
                  {fmtMoney(taxBreakdown.tdsAmount)}
                </span>
              </div>

              <div className="grid grid-cols-[100px_1fr_auto] items-center gap-3">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  TCS %
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={tcsPercent ?? 0}
                  onFocus={(e) => {
                    if (e.currentTarget.value === "0") e.currentTarget.select();
                  }}
                  onChange={(e) =>
                    setTcsPercent(toNum(e.target.value.replace(/^0+(?=\d)/, "")))
                  }
                  className="h-8 w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 text-right font-semibold outline-none focus:border-[#E8C16D]"
                />
                <span className="font-semibold tabular-nums">
                  <span className="text-slate-500 mr-2">TCS Amount.</span>₹{" "}
                  {fmtMoney(taxBreakdown.tcsAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2.5 font-bold text-emerald-600 dark:text-emerald-400">
                <span>Add / Less Amount.</span>
                <span className="tabular-nums">₹ {fmtMoney(computedAddLess)}</span>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  setAddLessAmount(computedAddLess);
                  setAddLessModalOpen(false);
                }}
                className="h-9 px-5 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {ledgerModalOpen && (
        <LedgerBookModal
          isOpen={ledgerModalOpen}
          onClose={() => setLedgerModalOpen(false)}
          onPartyCreated={handlePartyCreated}
        />
      )}
    </DashboardLayout>
  );
}
