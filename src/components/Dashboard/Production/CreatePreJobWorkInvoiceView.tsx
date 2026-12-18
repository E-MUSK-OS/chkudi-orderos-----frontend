"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  Eye,
  Plus,
  Save,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import type { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import type { PreJobWorkPartyOption } from "./services/preJobWorkOrder.service";
import {
  preJobWorkInvoiceService,
  type PreJobWorkInvoiceItem,
  type PreJobWorkPendingReturn,
} from "./services/preJobWorkInvoice.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const cellInput =
  "h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";

const INVOICE_TYPE_OPTIONS = [
  { value: "Tax Invoice", label: "Tax Invoice" },
  { value: "Retail Invoice", label: "Retail Invoice" },
  { value: "URD Tax Invoice", label: "URD Tax Invoice" },
];

const GST_PERCENT_OPTIONS = [
  { value: "0", label: "0 %" },
  { value: "5", label: "5 %" },
  { value: "12", label: "12 %" },
  { value: "18", label: "18 %" },
  { value: "28", label: "28 %" },
];

function todayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
}

function makeRowId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatPartyAddress(p: PreJobWorkPartyOption): string {
  return [p.addressLine1, p.addressLine2, p.city, p.state]
    .filter((s) => Boolean(s && String(s).trim()))
    .join(", ");
}

function extractStateCode(gst?: string | null): string {
  const s = String(gst || "").trim();
  const match = s.match(/^(\d{2})/);
  return match ? match[1] : "";
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const trimmed = String(val).trim();
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return trimmed;
  const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  return trimmed;
}

function sanitizeNumInput(raw: string): number {
  const cleaned = raw.replace(/^0+(?=\d)/, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export default function CreatePreJobWorkInvoiceView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id") || "";
  const returnIdsParam = searchParams.get("returnIds") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [invoiceNo, setInvoiceNo] = useState("PJWI/2026-2027/1");
  const [voucherNo, setVoucherNo] = useState("PJWIV/2026-2027/1");
  const [invoiceDate, setInvoiceDate] = useState(todayYmd());
  const [invoiceType, setInvoiceType] = useState("Tax Invoice");
  const [partyBillNo, setPartyBillNo] = useState("");
  const [brokerName, setBrokerName] = useState("");
  const [preparedBy, setPreparedBy] = useState("TOPLOT CK");
  const [remarks, setRemarks] = useState("");
  const [roundOff, setRoundOff] = useState(0);

  const [parties, setParties] = useState<PreJobWorkPartyOption[]>([]);
  const [pendingReturns, setPendingReturns] = useState<
    PreJobWorkPendingReturn[]
  >([]);

  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGst, setPartyGst] = useState("");
  const [partyStateCode, setPartyStateCode] = useState("");

  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);

  const [selectedReturnIds, setSelectedReturnIds] = useState<
    Record<string, boolean>
  >({});
  const [items, setItems] = useState<PreJobWorkInvoiceItem[]>([]);

  const [addPercent, setAddPercent] = useState(0);
  const [lessPercent, setLessPercent] = useState(0);
  const [gstPercent, setGstPercent] = useState(0);
  const [tdsPercent, setTdsPercent] = useState(0);
  const [tcsPercent, setTcsPercent] = useState(0);
  const [addLessModalOpen, setAddLessModalOpen] = useState(false);

  useEffect(() => {
    if (isEdit || returnIdsParam) return;
    const timer = window.setTimeout(() => setPartyDrawerOpen(true), 60);
    return () => window.clearTimeout(timer);
  }, [isEdit, returnIdsParam]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await preJobWorkInvoiceService.getAll();
        if (!active) return;
        setParties(data.parties || []);
        setPendingReturns(data.returns || []);
        if (data.preparedBy) setPreparedBy(data.preparedBy);

        if (editId) {
          const found = (data.invoices || []).find((i) => i.id === editId);
          if (!found) {
            toast.error("Pre Job Work Invoice not found");
            router.push("/dashboard/production/out-side/pre-job-work/invoice");
            return;
          }
          setInvoiceNo(found.invoiceNo);
          setVoucherNo(found.voucherNo || found.invoiceNo);
          setInvoiceDate(found.invoiceDate || todayYmd());
          setInvoiceType(found.invoiceType || "Tax Invoice");
          setPartyBillNo(found.partyBillNo || "");
          setBrokerName(found.brokerName || "");
          setPreparedBy(found.preparedBy || data.preparedBy || "TOPLOT CK");
          setRemarks(found.remarks || "");
          setRoundOff(Number(found.roundOff || 0));
          setPartyId(found.partyId || "");
          setPartyName(found.partyName || "");
          setPartyMobile(found.partyMobile || "");
          setPartyAddress(found.partyAddress || "");
          setPartyGst(found.partyGst || "");
          setPartyStateCode(
            found.partyStateCode || extractStateCode(found.partyGst)
          );
          setItems(Array.isArray(found.items) ? found.items : []);
          const firstTax = Array.isArray(found.addLessItems)
            ? found.addLessItems.find((x) => x.id === "tax-config")
            : null;
          if (firstTax?.label) {
            try {
              const cfg = JSON.parse(firstTax.label);
              setAddPercent(Number(cfg.addPercent || 0));
              setLessPercent(Number(cfg.lessPercent || 0));
              setGstPercent(Number(cfg.gstPercent || 0));
              setTdsPercent(Number(cfg.tdsPercent || 0));
              setTcsPercent(Number(cfg.tcsPercent || 0));
            } catch {
              // ignore
            }
          }
          const selMap: Record<string, boolean> = {};
          for (const rid of found.returnIds || []) selMap[rid] = true;
          setSelectedReturnIds(selMap);
        } else {
          setInvoiceNo(data.nextInvoiceNo || "PJWI/2026-2027/1");
          setVoucherNo(data.nextVoucherNo || "PJWIV/2026-2027/1");

          if (returnIdsParam) {
            const ids = returnIdsParam
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            const matched = (data.returns || []).filter((r) =>
              ids.includes(r.id)
            );
            if (matched.length > 0) {
              const first = matched[0];
              const p = (data.parties || []).find(
                (pt) =>
                  pt.id === first.partyId || pt.partyName === first.partyName
              );
              if (p) {
                setPartyId(p.id);
                setPartyName(p.partyName);
                setPartyMobile(p.phone || "");
                setPartyAddress(formatPartyAddress(p));
                setPartyGst(p.gstin || "");
                setPartyStateCode(extractStateCode(p.gstin));
              } else {
                setPartyName(first.partyName || "");
              }
              const nextRows: PreJobWorkInvoiceItem[] = [];
              const sel: Record<string, boolean> = {};
              for (const ret of matched) {
                sel[ret.id] = true;
                for (const it of ret.items || []) {
                  const qty = Number(it.returnQty || 0);
                  const rate = Number(it.processRate || it.rate || 0);
                  nextRows.push({
                    id: makeRowId(),
                    returnId: ret.id,
                    pjwrNo: ret.pjwrNo,
                    designMaterial: it.designMaterial || "-",
                    materialName: it.designMaterial || "-",
                    processName: it.processName || "Pre Job Work",
                    hsnCode: "",
                    partyChallanNo: ret.partyChallanNo || "-",
                    qty,
                    unit: it.unit || "MTR",
                    processRate: rate,
                    amount: Number((qty * rate).toFixed(2)),
                  });
                }
              }
              setSelectedReturnIds(sel);
              setItems(nextRows);
            }
          }
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load invoice data"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [editId, returnIdsParam, router]);

  const partyOptions = useMemo(
    () => parties.map((p) => ({ value: p.id, label: p.partyName })),
    [parties]
  );

  const brokerOptions = useMemo(
    () =>
      parties.map((p) => ({ value: p.partyName, label: p.partyName })),
    [parties]
  );

  const partyReturns = useMemo(() => {
    if (!partyId && !partyName) return [];
    return pendingReturns.filter(
      (r) =>
        (partyId && r.partyId === partyId) ||
        (partyName &&
          r.partyName.toLowerCase() === partyName.trim().toLowerCase())
    );
  }, [pendingReturns, partyId, partyName]);

  const handleSelectParty = (selectedId: string) => {
    const found = parties.find((p) => p.id === selectedId);
    if (!found) return;
    if (found.id !== partyId) {
      setSelectedReturnIds({});
      setItems([]);
    }
    setPartyId(found.id);
    setPartyName(found.partyName);
    setPartyMobile(found.phone || "");
    setPartyAddress(formatPartyAddress(found));
    const gst = found.gstin || "";
    setPartyGst(gst);
    setPartyStateCode(extractStateCode(gst));
  };

  const handleApplySelectedReturns = () => {
    const chosen = partyReturns.filter((r) => selectedReturnIds[r.id]);
    if (chosen.length === 0) {
      toast.error("Please select at least one pending return.");
      return;
    }
    const nextRows: PreJobWorkInvoiceItem[] = [];
    for (const ret of chosen) {
      for (const it of ret.items || []) {
        const qty = Number(it.returnQty || 0);
        const rate = Number(it.processRate || it.rate || 0);
        nextRows.push({
          id: makeRowId(),
          returnId: ret.id,
          pjwrNo: ret.pjwrNo,
          designMaterial: it.designMaterial || "-",
          materialName: it.designMaterial || "-",
          processName: it.processName || "Pre Job Work",
          hsnCode: "",
          partyChallanNo: ret.partyChallanNo || "-",
          qty,
          unit: it.unit || "MTR",
          processRate: rate,
          amount: Number((qty * rate).toFixed(2)),
        });
      }
    }
    setItems(nextRows);
    setPartyDrawerOpen(false);
  };

  const grossAmount = useMemo(
    () => items.reduce((s, i) => s + Number(i.amount || 0), 0),
    [items]
  );

  const taxBreakdown = useMemo(() => {
    const addAmount = Number(((grossAmount * addPercent) / 100).toFixed(2));
    const lessAmount = Number(((grossAmount * lessPercent) / 100).toFixed(2));
    const beforeGstAmount = Number(
      (grossAmount + addAmount - lessAmount).toFixed(2)
    );
    const gstAmount = Number(
      ((beforeGstAmount * gstPercent) / 100).toFixed(2)
    );
    const isIntraState = !partyStateCode || partyStateCode === "24";
    const sgstAmount = isIntraState
      ? Number((gstAmount / 2).toFixed(2))
      : 0;
    const cgstAmount = isIntraState
      ? Number((gstAmount / 2).toFixed(2))
      : 0;
    const igstAmount = isIntraState ? 0 : gstAmount;
    const afterGstAmount = Number((beforeGstAmount + gstAmount).toFixed(2));
    const tdsAmount = Number(
      ((beforeGstAmount * tdsPercent) / 100).toFixed(2)
    );
    const tcsAmount = Number(
      ((afterGstAmount * tcsPercent) / 100).toFixed(2)
    );
    const total = Number(
      (addAmount - lessAmount + gstAmount - tdsAmount + tcsAmount).toFixed(2)
    );
    return {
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
      total,
    };
  }, [
    grossAmount,
    addPercent,
    lessPercent,
    gstPercent,
    tdsPercent,
    tcsPercent,
    partyStateCode,
  ]);

  const addLessAmount = taxBreakdown.total;

  const netAmount = useMemo(
    () => Number((grossAmount + addLessAmount + roundOff).toFixed(2)),
    [grossAmount, addLessAmount, roundOff]
  );

  const handleSave = async () => {
    if (!partyName.trim()) {
      toast.error("Please select a party.");
      setPartyDrawerOpen(true);
      return;
    }
    if (items.length === 0) {
      toast.error("Please select at least one return item.");
      setPartyDrawerOpen(true);
      return;
    }

    setSaving(true);
    try {
      const returnIds = Array.from(
        new Set(
          items.map((i) => i.returnId).filter((s): s is string => Boolean(s))
        )
      );
      const payload = {
        invoiceNo,
        voucherNo,
        invoiceDate,
        invoiceType,
        partyBillNo,
        partyId,
        partyName,
        partyMobile,
        partyAddress,
        partyGst,
        partyStateCode,
        brokerName,
        preparedBy,
        remarks,
        roundOff,
        addLessAmount,
        addLessItems: [
          {
            id: "tax-config",
            label: JSON.stringify({
              addPercent,
              lessPercent,
              gstPercent,
              tdsPercent,
              tcsPercent,
            }),
            type: addLessAmount >= 0 ? ("Add" as const) : ("Less" as const),
            percent: 0,
            amount: addLessAmount,
          },
        ],
        items,
        returnIds,
      };
      if (isEdit) {
        await preJobWorkInvoiceService.update(editId, payload);
        toast.success(`Updated ${invoiceNo}`);
      } else {
        await preJobWorkInvoiceService.create(payload);
        toast.success(`Created ${invoiceNo}`);
      }
      router.push("/dashboard/production/out-side/pre-job-work/invoice");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to save Pre Job Work Invoice"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Invoice [ Pre Job Work ]">
      <div className="flex h-[calc(100dvh-140px)] min-h-0 flex-col gap-3 overflow-hidden">
        {/* Top Header */}
        <div
          className={`${panel} shrink-0 px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
        >
          <h1 className="text-base sm:text-lg font-bold text-[#111827] dark:text-white">
            Invoice [ Pre Job Work ]
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push(
                  "/dashboard/production/out-side/pre-job-work/invoice"
                )
              }
              className="inline-flex items-center gap-1.5 h-9 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] px-4 text-xs font-bold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to List</span>
            </button>
            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] text-xs font-bold">
              {voucherNo}
            </span>
            <div className="w-44">
              <DatePicker
                value={invoiceDate}
                onChange={(_, str) => setInvoiceDate(str || "")}
                placeholder="Invoice Date"
              />
            </div>
          </div>
        </div>

        {/* Sub-header */}
        <div
          className={`${panel} shrink-0 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap">Invoice Type</span>
              <div className="w-44">
                <ThemeSelectDropdown
                  value={invoiceType}
                  onChange={setInvoiceType}
                  options={INVOICE_TYPE_OPTIONS}
                  placeholder="Select Invoice Type"
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap">Party Bill No</span>
              <input
                type="text"
                value={partyBillNo}
                onChange={(e) => setPartyBillNo(e.target.value)}
                placeholder="Party Bill No"
                className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPartyDrawerOpen((o) => !o)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{partyName ? partyName : "Select Party"}</span>
            </button>
            <input
              type="text"
              readOnly
              value={partyStateCode}
              placeholder=""
              className="h-9 w-12 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-center text-xs font-bold text-[#111827] dark:text-white"
            />
            <span className="text-slate-400 font-bold">-</span>
            <input
              type="text"
              readOnly
              value={partyGst}
              placeholder="GSTIN"
              className="h-9 w-44 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3 text-xs font-semibold text-[#111827] dark:text-white"
            />
          </div>
        </div>

        {/* Main Workspace + Footer wrapped together */}
        <div className="relative min-h-0 overflow-x-clip flex-1 flex flex-col gap-3">
          {/* Items Table + Totals Card */}
          <div className={`${panel} min-h-0 p-3 sm:p-4 flex flex-col gap-3 flex-1`}>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-auto flex-1 min-h-0">
              <table className="w-full min-w-[1060px] text-sm border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="px-2.5 py-2.5 text-center w-10">No.</th>
                    <th className="px-2.5 py-2.5 text-left w-44">
                      Design Material.
                    </th>
                    <th className="px-2.5 py-2.5 text-left w-44">
                      Material Name.
                    </th>
                    <th className="px-2.5 py-2.5 text-left w-36">
                      Process Name.
                    </th>
                    <th className="px-2.5 py-2.5 text-left w-40">
                      HSN Code.
                    </th>
                    <th className="px-2.5 py-2.5 text-left w-40">
                      Party Challan No.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-28">Qty.</th>
                    <th className="px-2.5 py-2.5 text-right w-32">
                      Process Rate.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-40">Amt.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="px-4 py-14 text-center text-[#6B7280] dark:text-[#9CA3AF]"
                      >
                        Loading...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-16 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 text-[#6B7280] dark:text-[#9CA3AF]">
                          <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                            <ClipboardList className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-medium">
                            No data available
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    items.map((row, idx) => (
                      <tr key={row.id}>
                        <td className="px-2.5 py-2 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                          {idx + 1}
                        </td>
                        <td className="px-2.5 py-2">
                          <div className="font-semibold text-[#111827] dark:text-white">
                            {row.designMaterial}
                          </div>
                          <div className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                            {row.pjwrNo}
                          </div>
                        </td>
                        <td className="px-2.5 py-2 text-[#374151] dark:text-[#D1D5DB]">
                          {row.materialName}
                        </td>
                        <td className="px-2.5 py-2 text-[#374151] dark:text-[#D1D5DB]">
                          {row.processName}
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="text"
                            value={row.hsnCode}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? { ...r, hsnCode: e.target.value }
                                    : r
                                )
                              )
                            }
                            placeholder="HSN Code"
                            className={cellInput}
                          />
                        </td>
                        <td className="px-2.5 py-2 text-[#374151] dark:text-[#D1D5DB]">
                          {row.partyChallanNo || "-"}
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <div className="font-semibold text-[#111827] dark:text-white">
                            {row.qty}
                          </div>
                          <div className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                            {row.unit}
                          </div>
                        </td>
                        <td className="px-2.5 py-2 text-right font-semibold text-[#111827] dark:text-white">
                          ₹ {Number(row.processRate || 0).toFixed(2)}
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="text"
                            readOnly
                            disabled
                            value={`₹ ${Number(row.amount || 0).toLocaleString(
                              "en-IN",
                              {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              }
                            )}`}
                            className="h-8 w-full rounded-lg border border-[#E7E0D2] bg-slate-100 px-2 text-right text-xs font-semibold text-slate-700 cursor-not-allowed dark:border-white/[0.08] dark:bg-[#141B2D] dark:text-slate-200"
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Totals Breakdown */}
            <div className="border-t border-[#E7E0D2] dark:border-white/[0.08] pt-3 flex justify-end">
              <div className="w-full max-w-sm space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                    Gross Amount
                  </span>
                  <span className="font-bold text-[#111827] dark:text-white">
                    ₹{" "}
                    {grossAmount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setAddLessModalOpen(true)}
                    className="font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Add / Less Amount
                  </button>
                  <span className="font-bold text-[#111827] dark:text-white">
                    ₹{" "}
                    {addLessAmount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    Round Off
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="any"
                      value={roundOff}
                      onFocus={(e) => {
                        if (e.currentTarget.value === "0")
                          e.currentTarget.select();
                      }}
                      onChange={(e) => {
                        const n = Number(
                          e.target.value.replace(/^0+(?=\d)/, "")
                        );
                        setRoundOff(Number.isFinite(n) ? n : 0);
                      }}
                      className="h-7 w-20 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-2 text-right text-xs font-semibold text-[#111827] dark:text-white"
                    />
                    <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                      Round Off Value. ₹ {roundOff.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#E7E0D2] dark:border-white/[0.08] pt-2 text-sm">
                  <span className="font-bold text-[#111827] dark:text-white">
                    Net Amount
                  </span>
                  <span className="font-extrabold text-[#B88728] dark:text-[#E8C16D]">
                    ₹{" "}
                    {netAmount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Bar */}
          <div
            className={`${panel} shrink-0 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3`}
          >
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#D1D5DB]">
                  Broker Name
                </span>
                <div className="w-44">
                  <ThemeSelectDropdown
                    value={brokerName}
                    onChange={setBrokerName}
                    options={brokerOptions}
                    placeholder="Select Agent / Broker"
                    searchable
                    usePortal
                    className="w-full"
                    buttonClassName="h-9 sm:h-9 w-full justify-between rounded-xl border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF7F0] dark:bg-[#0B111E] text-xs px-3"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#D1D5DB]">
                  Remarks
                </span>
                <textarea
                  rows={1}
                  value={remarks}
                  onChange={(e) => {
                    setRemarks(e.target.value);
                    e.currentTarget.style.height = "auto";
                    e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                  }}
                  placeholder="Enter any remarks or notes hear."
                  className="min-h-[38px] w-72 sm:w-80 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF7F0] dark:bg-[#0B111E] px-3 py-2 text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D] resize-y overflow-hidden break-all"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#D1D5DB]">
                  Prepared By
                </span>
                <input
                  type="text"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  className="h-9 w-36 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF7F0] dark:bg-[#0B111E] px-3 text-xs font-semibold text-[#111827] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] px-5 py-2 text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "Saving..." : isEdit ? "Update" : "Save"}</span>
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
                    value={partyId}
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
                    onClick={() => setLedgerOpen(true)}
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
                      <p className="truncate font-bold mt-0.5 text-[#0A0E1A] dark:text-white">
                        {partyName || "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                      <span className="text-[10px] text-slate-400">Mobile</span>
                      <p className="truncate font-bold mt-0.5 text-[#0A0E1A] dark:text-white">
                        {partyMobile || "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                      <span className="text-[10px] text-slate-400">
                        Address
                      </span>
                      <p className="line-clamp-2 font-semibold mt-0.5 text-[#0A0E1A] dark:text-white">
                        {partyAddress || "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                      <span className="text-[10px] text-slate-400">GST</span>
                      <p className="truncate font-semibold mt-0.5 text-[#0A0E1A] dark:text-white">
                        {partyGst || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pending Return List */}
              <div className="rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] dark:border-white/[0.08] dark:bg-[#121620] overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase text-[#B88728] dark:text-[#E8C16D]">
                      <th className="py-2 px-3 text-center w-10">No.</th>
                      <th className="py-2 px-2 text-center w-8" />
                      <th className="py-2 px-3 text-left">Return No.</th>
                      <th className="py-2 px-3 text-left">Date.</th>
                      <th className="py-2 px-3 text-right">Qty.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {partyReturns.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500">
                            <div className="w-10 h-10 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                              <ClipboardList className="w-4 h-4" />
                            </div>
                            <span className="text-xs font-medium">
                              No pending Challan
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      partyReturns.map((ret, idx) => (
                        <tr key={ret.id}>
                          <td className="py-2.5 px-3 text-center text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(selectedReturnIds[ret.id])}
                              onChange={() =>
                                setSelectedReturnIds((prev) => ({
                                  ...prev,
                                  [ret.id]: !prev[ret.id],
                                }))
                              }
                              className="rounded border-slate-400 cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {ret.pjwrNo}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {ret.partyChallanNo || "-"}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                            {fmtDate(ret.returnDate)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                            {ret.totalReturnQty}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                <div className="p-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex justify-end">
                  <button
                    type="button"
                    onClick={handleApplySelectedReturns}
                    className="inline-flex items-center gap-1.5 h-8 px-4 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>OK</span>
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Add & Less Modal */}
      {addLessModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl p-6 space-y-3.5 text-xs">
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
                onClick={() => setAddLessModalOpen(false)}
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white pt-1">
              <span>Gross Amount</span>
              <span className="tabular-nums">
                ₹{" "}
                {grossAmount.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>

            <div className="grid grid-cols-[100px_1fr_auto] items-center gap-3">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Add %
              </span>
              <input
                type="number"
                min={0}
                step="any"
                value={addPercent}
                onFocus={(e) => {
                  if (e.currentTarget.value === "0") e.currentTarget.select();
                }}
                onChange={(e) => setAddPercent(sanitizeNumInput(e.target.value))}
                className="h-8 w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 text-right font-semibold outline-none focus:border-[#E8C16D]"
              />
              <span className="font-semibold tabular-nums">
                <span className="text-slate-500 mr-2">Add Amount.</span>₹{" "}
                {taxBreakdown.addAmount.toFixed(2)}
              </span>
            </div>

            <div className="grid grid-cols-[100px_1fr_auto] items-center gap-3">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Less %
              </span>
              <input
                type="number"
                min={0}
                step="any"
                value={lessPercent}
                onFocus={(e) => {
                  if (e.currentTarget.value === "0") e.currentTarget.select();
                }}
                onChange={(e) =>
                  setLessPercent(sanitizeNumInput(e.target.value))
                }
                className="h-8 w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 text-right font-semibold outline-none focus:border-[#E8C16D]"
              />
              <span className="font-semibold tabular-nums">
                <span className="text-slate-500 mr-2">Less Amount.</span>₹{" "}
                {taxBreakdown.lessAmount.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3.5 py-2 font-bold text-slate-900 dark:text-white">
              <span>Before GST Amount.</span>
              <span className="tabular-nums">
                ₹ {taxBreakdown.beforeGstAmount.toFixed(2)}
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
                {taxBreakdown.gstAmount.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span className="font-semibold">SGST.</span>
              <span className="font-semibold tabular-nums">
                ₹ {taxBreakdown.sgstAmount.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span className="font-semibold">CGST.</span>
              <span className="font-semibold tabular-nums">
                ₹ {taxBreakdown.cgstAmount.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span className="font-semibold">IGST.</span>
              <span className="font-semibold tabular-nums">
                ₹ {taxBreakdown.igstAmount.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3.5 py-2 font-bold text-slate-900 dark:text-white">
              <span>After GST Amount.</span>
              <span className="tabular-nums">
                ₹ {taxBreakdown.afterGstAmount.toFixed(2)}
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
                value={tdsPercent}
                onFocus={(e) => {
                  if (e.currentTarget.value === "0") e.currentTarget.select();
                }}
                onChange={(e) => setTdsPercent(sanitizeNumInput(e.target.value))}
                className="h-8 w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 text-right font-semibold outline-none focus:border-[#E8C16D]"
              />
              <span className="font-semibold tabular-nums">
                <span className="text-slate-500 mr-2">TDS Amount.</span>₹{" "}
                {taxBreakdown.tdsAmount.toFixed(2)}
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
                value={tcsPercent}
                onFocus={(e) => {
                  if (e.currentTarget.value === "0") e.currentTarget.select();
                }}
                onChange={(e) => setTcsPercent(sanitizeNumInput(e.target.value))}
                className="h-8 w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 text-right font-semibold outline-none focus:border-[#E8C16D]"
              />
              <span className="font-semibold tabular-nums">
                <span className="text-slate-500 mr-2">TCS Amount.</span>₹{" "}
                {taxBreakdown.tcsAmount.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2.5 font-bold text-emerald-600 dark:text-emerald-400">
              <span>Add / Less Amount.</span>
              <span className="tabular-nums">
                ₹ {taxBreakdown.total.toFixed(2)}
              </span>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setAddLessModalOpen(false)}
                className="inline-flex items-center justify-center h-9 px-5 rounded-xl bg-white text-[#111827] border border-[#E7E0D2] dark:border-white/[0.14] text-xs font-bold hover:bg-[#FFF9EC] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <LedgerBookModal
        isOpen={ledgerOpen}
        onClose={() => setLedgerOpen(false)}
        onPartyCreated={(createdParty: Party) => {
          setParties((prev) => [
            {
              id: createdParty.id,
              partyName: createdParty.partyName,
              phone: createdParty.phone || undefined,
              gstin: createdParty.gstin || undefined,
              addressLine1: createdParty.addressLine1 || undefined,
              addressLine2: createdParty.addressLine2 || undefined,
              city: createdParty.city || undefined,
              state: createdParty.state || undefined,
            },
            ...prev,
          ]);
          setPartyId(createdParty.id);
          setPartyName(createdParty.partyName);
          setPartyMobile(createdParty.phone || "");
          setPartyAddress(
            [
              createdParty.addressLine1,
              createdParty.addressLine2,
              createdParty.city,
              createdParty.state,
            ]
              .filter(Boolean)
              .join(", ")
          );
          const gst = createdParty.gstin || "";
          setPartyGst(gst);
          setPartyStateCode(extractStateCode(gst));
          setLedgerOpen(false);
        }}
      />
    </DashboardLayout>
  );
}
