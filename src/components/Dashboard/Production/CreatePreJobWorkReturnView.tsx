"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  ExternalLink,
  Eye,
  ListChecks,
  Plus,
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
import type { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import type { PreJobWorkPartyOption } from "./services/preJobWorkOrder.service";
import {
  preJobWorkReturnService,
  type PreJobWorkOrderLookup,
  type PreJobWorkReturnExpense,
  type PreJobWorkReturnItem,
  type PreJobWorkTakaRow,
} from "./services/preJobWorkReturn.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const cellInput =
  "h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";

const PROCESS_OPTIONS = [
  { value: "Digital", label: "Digital" },
  { value: "Re-Digital", label: "Re-Digital" },
  { value: "Embroidery", label: "Embroidery" },
  { value: "Re-Embroidery", label: "Re-Embroidery" },
];

const PARTICULAR_OPTIONS = [
  { value: "Transport", label: "Transport" },
  { value: "Hamali", label: "Hamali" },
  { value: "Loading / Unloading", label: "Loading / Unloading" },
  { value: "Packing", label: "Packing" },
  { value: "Other", label: "Other" },
];

const STATUS_OPTIONS = [
  { value: "Pending", label: "Pending" },
  { value: "Partial", label: "Partial" },
  { value: "Complete", label: "Complete" },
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

function makeEmptyRow(): PreJobWorkReturnItem {
  return {
    id: makeRowId(),
    pjwoNo: "",
    designMaterial: "",
    color: "",
    lotNo: "-",
    processName: "",
    processRate: 0,
    orderQty: 0,
    pastReturnQty: 0,
    pendingQty: 0,
    returnQty: 0,
    consumeQty: 0,
    shortQty: 0,
    shortPercent: 0,
    rate: 0,
    amount: 0,
    unit: "",
  };
}

function formatPartyAddress(p: PreJobWorkPartyOption): string {
  return [p.addressLine1, p.addressLine2, p.city, p.state]
    .filter((s) => Boolean(s && String(s).trim()))
    .join(", ");
}

function sanitizeNumInput(raw: string): number {
  const cleaned = raw.replace(/^0+(?=\d)/, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export default function CreatePreJobWorkReturnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [pjwrNo, setPjwrNo] = useState("PJWR/2026-2027/1");
  const [returnDate, setReturnDate] = useState(todayYmd());
  const [partyChallanNo, setPartyChallanNo] = useState("");
  const [partyGatePassNo, setPartyGatePassNo] = useState("");
  const [preparedBy, setPreparedBy] = useState("TOPLOT CK");
  const [checkedBy, setCheckedBy] = useState("");
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState("Pending");
  const [additionalExpense, setAdditionalExpense] = useState(0);
  const [expenses, setExpenses] = useState<PreJobWorkReturnExpense[]>([]);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [draftExpenses, setDraftExpenses] = useState<PreJobWorkReturnExpense[]>(
    []
  );
  const [ledgerTargetExpenseId, setLedgerTargetExpenseId] = useState<
    string | null
  >(null);

  const [takaModalItemId, setTakaModalItemId] = useState<string | null>(null);
  const [draftTakas, setDraftTakas] = useState<PreJobWorkTakaRow[]>([]);

  const [parties, setParties] = useState<PreJobWorkPartyOption[]>([]);
  const [orders, setOrders] = useState<PreJobWorkOrderLookup[]>([]);

  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGst, setPartyGst] = useState("");
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);

  const [items, setItems] = useState<PreJobWorkReturnItem[]>([]);

  useEffect(() => {
    if (isEdit) return;
    const timer = window.setTimeout(() => setPartyDrawerOpen(true), 60);
    return () => window.clearTimeout(timer);
  }, [isEdit]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await preJobWorkReturnService.getAll();
        if (!active) return;
        setParties(data.parties || []);
        setOrders(data.orders || []);
        if (data.preparedBy) setPreparedBy(data.preparedBy);

        if (editId) {
          const found = (data.returns || []).find((r) => r.id === editId);
          if (!found) {
            toast.error("Pre Job Work Return not found");
            router.push("/dashboard/production/out-side/pre-job-work/return");
            return;
          }
          setPjwrNo(found.pjwrNo);
          setReturnDate(found.returnDate || todayYmd());
          setPartyChallanNo(found.partyChallanNo || "");
          setPartyGatePassNo(found.partyGatePassNo || "");
          setPreparedBy(found.preparedBy || data.preparedBy || "TOPLOT CK");
          setCheckedBy(found.checkedBy || "");
          setRemarks(found.remarks || "");
          setStatus(found.status || "Pending");
          const loadedExpenses = Array.isArray(found.expenses)
            ? found.expenses
            : [];
          setExpenses(loadedExpenses);
          setAdditionalExpense(
            Number(
              found.additionalExpenseTotal ||
                loadedExpenses.reduce(
                  (s, e) => s + Number(e.amount || 0),
                  0
                )
            )
          );
          setPartyId(found.partyId || "");
          setPartyName(found.partyName || "");
          setPartyMobile(found.partyMobile || "");
          setPartyAddress(found.partyAddress || "");
          setPartyGst(found.partyGst || "");
          setItems(Array.isArray(found.items) ? found.items : []);
        } else {
          setPjwrNo(data.nextPjwrNo || "PJWR/2026-2027/1");
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load return data"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [editId, router]);

  const partyOptions = useMemo(
    () => parties.map((p) => ({ value: p.id, label: p.partyName })),
    [parties]
  );

  const filteredOrders = useMemo(() => {
    if (!partyId && !partyName) return orders;
    const matched = orders.filter(
      (o) =>
        (partyId && o.partyId === partyId) ||
        (partyName &&
          o.partyName.toLowerCase() === partyName.trim().toLowerCase())
    );
    return matched.length > 0 ? matched : orders;
  }, [orders, partyId, partyName]);

  const designMaterialOptions = useMemo(() => {
    const set = new Set<string>();
    for (const o of filteredOrders) {
      for (const it of o.items || []) {
        if (it.designMaterial) set.add(it.designMaterial);
      }
    }
    return Array.from(set).map((s) => ({ value: s, label: s }));
  }, [filteredOrders]);

  const checkedByOptions = useMemo(() => {
    const set = new Set<string>();
    if (preparedBy) set.add(preparedBy);
    for (const p of parties) {
      if (p.partyName) set.add(p.partyName);
    }
    return Array.from(set).map((v) => ({ value: v, label: v }));
  }, [preparedBy, parties]);

  const handleSelectParty = (selectedId: string) => {
    const found = parties.find((p) => p.id === selectedId);
    if (!found) return;
    setPartyId(found.id);
    setPartyName(found.partyName);
    setPartyMobile(found.phone || "");
    setPartyAddress(formatPartyAddress(found));
    setPartyGst(found.gstin || "");
    setPartyDrawerOpen(false);
  };

  const handleSelectDesignMaterial = (rowId: string, sku: string) => {
    const matchingOrder = filteredOrders.find((o) =>
      (o.items || []).some((it) => it.designMaterial === sku)
    );
    const matchedItem = matchingOrder?.items?.find(
      (it) => it.designMaterial === sku
    );
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        if (!matchingOrder || !matchedItem) {
          return { ...row, designMaterial: sku };
        }
        const ordQty = Number(matchedItem.orderQty || 0);
        const pastRet = Number(matchingOrder.totalReturnQty || 0);
        const pendQty = Math.max(0, ordQty - pastRet);
        return {
          ...row,
          designMaterial: sku,
          pjwoNo: matchingOrder.orderNo,
          color: matchedItem.color || "",
          lotNo: matchedItem.lotNo || "-",
          orderQty: ordQty,
          pastReturnQty: pastRet,
          pendingQty: pendQty,
          unit: matchedItem.unit || "KG",
        };
      })
    );
  };

  const handleSelectOrder = (rowId: string, orderNo: string) => {
    const order = orders.find((o) => o.orderNo === orderNo);
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        if (!order) return { ...row, pjwoNo: orderNo };
        const matched =
          order.items?.find((i) => i.designMaterial === row.designMaterial) ||
          order.items?.[0];
        const ordQty = Number(matched?.orderQty || order.totalOrderQty || 0);
        const pastRet = Number(order.totalReturnQty || 0);
        const pendQty = Math.max(0, ordQty - pastRet);
        return {
          ...row,
          pjwoNo: order.orderNo,
          designMaterial: row.designMaterial || matched?.designMaterial || "",
          color: matched?.color || "",
          lotNo: matched?.lotNo || "-",
          orderQty: ordQty,
          pastReturnQty: pastRet,
          pendingQty: pendQty,
          unit: matched?.unit || "KG",
        };
      })
    );
  };

  const handleNumChange = (
    rowId: string,
    field: "processRate" | "returnQty" | "consumeQty",
    raw: string
  ) => {
    const val = sanitizeNumInput(raw);
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const next = { ...row, [field]: val };
        const con = Number(next.consumeQty || 0);
        const ret = Number(next.returnQty || 0);
        const procRate = Number(next.processRate || 0);
        const pend = Number(next.pendingQty || 0);
        const shortQty = Math.max(0, (con > 0 ? con : pend) - ret);
        next.shortQty = Number(shortQty.toFixed(2));
        const base = con > 0 ? con : pend;
        next.shortPercent =
          base > 0 ? Number(((shortQty / base) * 100).toFixed(2)) : 0;
        next.rate = procRate;
        next.amount = Number((ret * procRate).toFixed(2));
        return next;
      })
    );
  };

  const openTakaModal = (row: PreJobWorkReturnItem) => {
    setTakaModalItemId(row.id);
    if (Array.isArray(row.takas) && row.takas.length > 0) {
      setDraftTakas(row.takas.map((t) => ({ ...t })));
    } else {
      setDraftTakas([
        {
          id: makeRowId(),
          stnNo: "-",
          originalTakaNo: "0",
          pendingIssueQty: 0,
          baseRate: 0,
          returnTakaNo: "",
          width: "0",
          gsm: "0",
          returnQty: Number(row.returnQty || 0),
          pendingQty: 0,
          shortQty: 0,
          shortPercent: 0,
          finalRate: Number(row.processRate || row.rate || 0),
        },
      ]);
    }
  };

  const updateTakaField = (
    takaId: string,
    field: keyof PreJobWorkTakaRow,
    value: string | number
  ) => {
    setDraftTakas((prev) =>
      prev.map((t) => {
        if (t.id !== takaId) return t;
        const next = { ...t, [field]: value };
        const issue = Number(next.pendingIssueQty || 0);
        const ret = Number(next.returnQty || 0);
        const short = Math.max(0, issue - ret);
        next.shortQty = Number(short.toFixed(2));
        next.shortPercent =
          issue > 0 ? Number(((short / issue) * 100).toFixed(2)) : 0;
        next.finalRate = Number(
          (Number(next.baseRate || 0) || Number(next.finalRate || 0)).toFixed(2)
        );
        return next;
      })
    );
  };

  const handleSaveTakas = () => {
    if (!takaModalItemId) return;
    const totalRet = draftTakas.reduce(
      (s, t) => s + Number(t.returnQty || 0),
      0
    );
    const totalShort = draftTakas.reduce(
      (s, t) => s + Number(t.shortQty || 0),
      0
    );
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== takaModalItemId) return row;
        const nextRet = totalRet > 0 ? totalRet : row.returnQty;
        const base =
          Number(row.consumeQty || 0) > 0
            ? Number(row.consumeQty)
            : Number(row.pendingQty || 0);
        const nextShort =
          totalShort > 0 ? totalShort : Math.max(0, base - nextRet);
        const nextShortPct =
          base > 0 ? Number(((nextShort / base) * 100).toFixed(2)) : 0;
        const procRate = Number(row.processRate || 0);
        return {
          ...row,
          takas: draftTakas,
          returnQty: Number(nextRet.toFixed(2)),
          shortQty: Number(nextShort.toFixed(2)),
          shortPercent: nextShortPct,
          amount: Number((nextRet * procRate).toFixed(2)),
        };
      })
    );
    setTakaModalItemId(null);
    toast.success("Return taka details saved.");
  };

  const handleSubmit = async () => {
    if (!partyName.trim()) {
      toast.error("Please select a party.");
      setPartyDrawerOpen(true);
      return;
    }
    const validItems = items.filter(
      (i) => i.pjwoNo.trim() || i.designMaterial.trim()
    );
    if (validItems.length === 0) {
      toast.error("Please add at least one return row.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        pjwrNo,
        returnDate,
        partyId,
        partyName,
        partyMobile,
        partyAddress,
        partyGst,
        partyChallanNo,
        partyGatePassNo,
        preparedBy,
        checkedBy,
        remarks,
        status,
        items: validItems,
        expenses,
      };
      if (isEdit) {
        await preJobWorkReturnService.update(editId, payload);
        toast.success(`Updated ${pjwrNo}`);
      } else {
        await preJobWorkReturnService.create(payload);
        toast.success(`Created ${pjwrNo}`);
      }
      router.push("/dashboard/production/out-side/pre-job-work/return");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to save Pre Job Work Return"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Return [ Pre Job Work ]">
      <div className="flex h-[calc(100dvh-140px)] min-h-0 flex-col gap-3 overflow-hidden">
        {/* Top Header */}
        <div
          className={`${panel} shrink-0 px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
        >
          <h1 className="text-base sm:text-lg font-bold text-[#111827] dark:text-white">
            Return [ Pre Job Work ]
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/out-side/pre-job-work/return")
              }
              className="inline-flex items-center gap-1.5 h-9 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] px-4 text-xs font-bold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to List</span>
            </button>
            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] text-xs font-bold">
              {pjwrNo}
            </span>
            <div className="w-44">
              <DatePicker
                value={returnDate}
                onChange={(_, str) => setReturnDate(str || "")}
                placeholder="Return Date"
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
              <span className="whitespace-nowrap">Party Challan No</span>
              <input
                type="text"
                value={partyChallanNo}
                onChange={(e) => setPartyChallanNo(e.target.value)}
                placeholder="Party Challan No"
                className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap">Party Gate Pass No.</span>
              <input
                type="text"
                value={partyGatePassNo}
                onChange={(e) => setPartyGatePassNo(e.target.value)}
                placeholder="Party Gate Pass No."
                className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isEdit && (
              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/dashboard/production/out-side/pre-job-work/return/view/${editId}`
                  )
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-4 text-xs font-bold text-[#111827] dark:text-white hover:border-[#E8C16D] cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Print</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPartyDrawerOpen((o) => !o)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{partyName ? partyName : "Select Party"}</span>
            </button>
          </div>
        </div>

        {/* Main Workspace + Footer wrapped together */}
        <div className="relative min-h-0 overflow-x-clip flex-1 flex flex-col gap-3">
          {/* Return Material Detail. */}
          <div className={`${panel} min-h-0 p-3 sm:p-4 flex flex-col gap-3 flex-1`}>
            <h2 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
              Return Material Detail.
            </h2>

            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-auto flex-1 min-h-0">
              <table className="w-full min-w-[1160px] text-sm border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs lg:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="px-2.5 py-2.5 text-center w-10">No.</th>
                    <th className="px-2.5 py-2.5 text-left w-56">
                      Design &amp; Material Name.
                    </th>
                    <th className="px-2.5 py-2.5 text-left w-44">
                      PJWO No &amp; Order Qty.
                    </th>
                    <th className="px-2.5 py-2.5 text-left w-32">
                      Process Name.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-24">
                      Process Rate.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-24">
                      Past Ret. Qty.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-24">
                      Pending Qty.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-24">Ret. Qty.</th>
                    <th className="px-2.5 py-2.5 text-center w-16">Detail.</th>
                    <th className="px-2.5 py-2.5 text-right w-24">Con. Qty</th>
                    <th className="px-2.5 py-2.5 text-right w-24">
                      Short Per(%).
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-24">Rate.</th>
                    <th className="px-2.5 py-2.5 text-center w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={13}
                        className="px-4 py-12 text-center text-[#6B7280] dark:text-[#9CA3AF]"
                      >
                        Loading...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="px-4 py-12 text-center">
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
                    items.map((row, idx) => {
                      const matchingOrders = row.designMaterial
                        ? filteredOrders.filter((o) =>
                            (o.items || []).some(
                              (i) => i.designMaterial === row.designMaterial
                            )
                          )
                        : filteredOrders;
                      const pjwoOpts = matchingOrders.map((o) => ({
                        value: o.orderNo,
                        label: o.orderNo,
                      }));
                      return (
                        <tr key={row.id}>
                          <td className="px-2.5 py-2 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                            {idx + 1}
                          </td>
                          <td className="px-2.5 py-2">
                            <ThemeSelectDropdown
                              value={row.designMaterial}
                              onChange={(val) =>
                                handleSelectDesignMaterial(row.id, val)
                              }
                              options={designMaterialOptions}
                              placeholder="Select..."
                              searchable
                              searchPlaceholder="Search select..."
                              usePortal
                              className="w-full"
                              buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs px-2.5"
                            />
                          </td>
                          <td className="px-2.5 py-2 space-y-1">
                            <ThemeSelectDropdown
                              value={row.pjwoNo}
                              onChange={(val) => handleSelectOrder(row.id, val)}
                              options={pjwoOpts}
                              placeholder="Select PJWO No"
                              searchable
                              usePortal
                              className="w-full"
                              buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs px-2"
                            />
                            <div className="text-[11px] font-bold text-[#111827] dark:text-slate-200 pl-1">
                              {row.orderQty || 0}
                            </div>
                          </td>
                          <td className="px-2.5 py-2">
                            <ThemeSelectDropdown
                              value={row.processName || ""}
                              onChange={(val) =>
                                setItems((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id
                                      ? { ...r, processName: val }
                                      : r
                                  )
                                )
                              }
                              options={PROCESS_OPTIONS}
                              placeholder="Select"
                              usePortal
                              className="w-full"
                              buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs px-2"
                            />
                          </td>
                          <td className="px-2.5 py-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={row.processRate ?? 0}
                              onFocus={(e) => {
                                if (e.target.value === "0") e.target.select();
                              }}
                              onChange={(e) =>
                                handleNumChange(
                                  row.id,
                                  "processRate",
                                  e.target.value
                                )
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="px-2.5 py-2 text-right font-semibold text-[#111827] dark:text-white">
                            {row.pastReturnQty ?? 0}
                          </td>
                          <td className="px-2.5 py-2 text-right font-semibold text-[#111827] dark:text-white">
                            {row.pendingQty}
                          </td>
                          <td className="px-2.5 py-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={row.returnQty}
                              onFocus={(e) => {
                                if (e.target.value === "0") e.target.select();
                              }}
                              onChange={(e) =>
                                handleNumChange(
                                  row.id,
                                  "returnQty",
                                  e.target.value
                                )
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="px-2.5 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => openTakaModal(row)}
                              title="Return Taka Detail"
                              className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border cursor-pointer ${
                                (row.takas?.length || 0) > 0
                                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-500"
                                  : "border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
                              }`}
                            >
                              <ListChecks className="w-3.5 h-3.5" />
                            </button>
                          </td>
                          <td className="px-2.5 py-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={row.consumeQty ?? 0}
                              onFocus={(e) => {
                                if (e.target.value === "0") e.target.select();
                              }}
                              onChange={(e) =>
                                handleNumChange(
                                  row.id,
                                  "consumeQty",
                                  e.target.value
                                )
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="px-2.5 py-2 text-right font-semibold text-[#111827] dark:text-slate-200 whitespace-nowrap">
                            {Number(row.shortPercent || 0).toFixed(2)} %
                          </td>
                          <td className="px-2.5 py-2 text-right font-semibold text-[#111827] dark:text-slate-200 whitespace-nowrap">
                            ₹ {Number(row.rate || 0).toFixed(2)}
                          </td>
                          <td className="px-2.5 py-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setItems((prev) =>
                                  prev.filter((r) => r.id !== row.id)
                                )
                              }
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={isEdit}
                onClick={() => setItems((prev) => [...prev, makeEmptyRow()])}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8C16D]/45 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] px-3.5 py-1.5 text-xs font-semibold shadow-sm hover:bg-[#F4D37C]/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDraftExpenses(expenses.map((e) => ({ ...e })));
                    setExpenseModalOpen(true);
                  }}
                  className="text-xs font-bold text-[#111827] dark:text-[#D1D5DB] hover:text-[#B88728] dark:hover:text-[#E8C16D] cursor-pointer"
                >
                  Additional Expense.
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftExpenses(expenses.map((e) => ({ ...e })));
                    setExpenseModalOpen(true);
                  }}
                  className="h-8 w-40 rounded-lg border border-[#E7E0D2] bg-white px-2.5 text-right text-xs font-semibold text-[#111827] hover:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white cursor-pointer"
                >
                  {additionalExpense}
                </button>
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
                  Remarks.
                </span>
                <textarea
                  rows={1}
                  value={remarks}
                  onChange={(e) => {
                    setRemarks(e.target.value);
                    e.currentTarget.style.height = "auto";
                    e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                  }}
                  placeholder="Write remarks"
                  className="min-h-[38px] w-72 sm:w-80 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF7F0] dark:bg-[#0B111E] px-3 py-2 text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D] resize-y overflow-hidden break-all"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#D1D5DB]">
                  Checked By
                </span>
                <div className="w-36">
                  <ThemeSelectDropdown
                    value={checkedBy}
                    onChange={setCheckedBy}
                    options={checkedByOptions}
                    placeholder="Select ..."
                    searchable
                    usePortal
                    className="w-full"
                    buttonClassName="h-9 sm:h-9 w-full justify-between rounded-xl border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF7F0] dark:bg-[#0B111E] text-xs px-3"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#D1D5DB]">
                  Prepared By.
                </span>
                <input
                  type="text"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  className="h-9 w-36 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF7F0] dark:bg-[#0B111E] px-3 text-xs font-semibold text-[#111827] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                />
              </div>

              {isEdit && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#D1D5DB]">
                    Status.
                  </span>
                  <div className="w-32">
                    <ThemeSelectDropdown
                      value={status}
                      onChange={setStatus}
                      options={STATUS_OPTIONS}
                      usePortal
                      className="w-full"
                      buttonClassName="h-9 sm:h-9 rounded-xl border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF7F0] dark:bg-[#0B111E] text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] px-5 py-2 text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "Saving..." : isEdit ? "Update" : "Save"}</span>
            </button>
          </div>

          {/* Inline Slide-over Party Details Drawer */}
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
                Party Details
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
            </div>
          </aside>
        </div>
      </div>

      {/* Return Taka Detail Modal */}
      {takaModalItemId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-[96vw] max-w-[96vw] xl:max-w-[1560px] rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Return Taka Detail
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter issue &amp; return taka details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTakaModalItemId(null)}
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto">
              <table className="w-full min-w-[1040px] text-xs border-collapse">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                    <th
                      colSpan={4}
                      className="py-2 px-2 text-center border-r border-[#F5E6BE] dark:border-white/[0.08]"
                    >
                      ISSUE TAKA
                    </th>
                    <th colSpan={8} className="py-2 px-2 text-center">
                      RETURN TAKA
                    </th>
                    <th className="py-2 px-2" />
                  </tr>
                  <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11]/80 border-b border-[#F5E6BE] dark:border-white/[0.08] text-[10px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="py-2 px-2 text-left">STN No.</th>
                    <th className="py-2 px-2 text-left">Original Taka No.</th>
                    <th className="py-2 px-2 text-right">Pending Issue Qty</th>
                    <th className="py-2 px-2 text-right border-r border-[#F5E6BE] dark:border-white/[0.08]">
                      Base Rate
                    </th>
                    <th className="py-2 px-2 text-left">Return Taka No.</th>
                    <th className="py-2 px-2 text-right w-16">Width</th>
                    <th className="py-2 px-2 text-right w-16">GSM</th>
                    <th className="py-2 px-2 text-right w-24">Return Qty</th>
                    <th className="py-2 px-2 text-right w-20">Pending Qty</th>
                    <th className="py-2 px-2 text-right w-20">Short Qty</th>
                    <th className="py-2 px-2 text-right w-16">Short %</th>
                    <th className="py-2 px-2 text-right w-20">Final Rate</th>
                    <th className="py-2 px-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                  {draftTakas.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 px-2 font-medium whitespace-nowrap text-slate-700 dark:text-slate-200">
                        {t.stnNo || "-"}
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={t.originalTakaNo}
                          onChange={(e) =>
                            updateTakaField(
                              t.id,
                              "originalTakaNo",
                              e.target.value
                            )
                          }
                          className={cellInput}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          value={t.pendingIssueQty}
                          onFocus={(e) => {
                            if (e.currentTarget.value === "0")
                              e.currentTarget.select();
                          }}
                          onChange={(e) =>
                            updateTakaField(
                              t.id,
                              "pendingIssueQty",
                              sanitizeNumInput(e.target.value)
                            )
                          }
                          className={`${cellInput} text-right`}
                        />
                      </td>
                      <td className="py-2 px-2 border-r border-[#E7E0D2] dark:border-white/[0.08]">
                        <input
                          type="number"
                          min={0}
                          value={t.baseRate}
                          onFocus={(e) => {
                            if (e.currentTarget.value === "0")
                              e.currentTarget.select();
                          }}
                          onChange={(e) =>
                            updateTakaField(
                              t.id,
                              "baseRate",
                              sanitizeNumInput(e.target.value)
                            )
                          }
                          className={`${cellInput} text-right`}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={t.returnTakaNo}
                          onChange={(e) =>
                            updateTakaField(
                              t.id,
                              "returnTakaNo",
                              e.target.value
                            )
                          }
                          placeholder="Taka No"
                          className={cellInput}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={t.width}
                          onChange={(e) =>
                            updateTakaField(t.id, "width", e.target.value)
                          }
                          className={`${cellInput} text-right`}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={t.gsm}
                          onChange={(e) =>
                            updateTakaField(t.id, "gsm", e.target.value)
                          }
                          className={`${cellInput} text-right`}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          value={t.returnQty}
                          onFocus={(e) => {
                            if (e.currentTarget.value === "0")
                              e.currentTarget.select();
                          }}
                          onChange={(e) =>
                            updateTakaField(
                              t.id,
                              "returnQty",
                              sanitizeNumInput(e.target.value)
                            )
                          }
                          className={`${cellInput} text-right font-bold`}
                        />
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums text-slate-700 dark:text-slate-200">
                        {Number(t.pendingQty || 0).toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums text-rose-500 font-semibold">
                        {Number(t.shortQty || 0).toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums text-slate-700 dark:text-slate-200">
                        {Number(t.shortPercent || 0).toFixed(1)}%
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums font-semibold text-slate-800 dark:text-white">
                        {Number(t.finalRate || 0).toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftTakas((prev) =>
                              prev.filter((r) => r.id !== t.id)
                            )
                          }
                          className="w-7 h-7 rounded-lg text-rose-500 hover:bg-rose-500/10 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-4 py-2 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span>
                Takas{" "}
                <strong className="text-slate-900 dark:text-white">
                  {draftTakas.length}
                </strong>
              </span>
              <span>|</span>
              <span>
                Issue Qty{" "}
                <strong className="text-slate-900 dark:text-white">
                  {draftTakas
                    .reduce((s, t) => s + Number(t.pendingIssueQty || 0), 0)
                    .toFixed(2)}
                </strong>
              </span>
              <span>|</span>
              <span>
                Return{" "}
                <strong className="text-slate-900 dark:text-white">
                  {draftTakas
                    .reduce((s, t) => s + Number(t.returnQty || 0), 0)
                    .toFixed(2)}
                </strong>
              </span>
              <span>|</span>
              <span>
                Short{" "}
                <strong className="text-rose-500">
                  {draftTakas
                    .reduce((s, t) => s + Number(t.shortQty || 0), 0)
                    .toFixed(2)}
                </strong>
              </span>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() =>
                  setDraftTakas((prev) => [
                    ...prev,
                    {
                      id: makeRowId(),
                      stnNo: "-",
                      originalTakaNo: "0",
                      pendingIssueQty: 0,
                      baseRate: 0,
                      returnTakaNo: "",
                      width: "0",
                      gsm: "0",
                      returnQty: 0,
                      pendingQty: 0,
                      shortQty: 0,
                      shortPercent: 0,
                      finalRate: 0,
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#E8C16D]/45 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Taka
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTakaModalItemId(null)}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleSaveTakas}
                  className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Additional Expenses Modal */}
      {expenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-5xl rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Additional Expenses
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage additional expenses for this pre job work return
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(false)}
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto">
              <table className="w-full min-w-[820px] text-xs border-collapse">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[10px] font-bold uppercase text-[#6A4D1D] dark:text-[#E8C16D]">
                    <th className="py-2.5 px-3 text-left w-10">No.</th>
                    <th className="py-2.5 px-2 text-left w-48">Particulars</th>
                    <th className="py-2.5 px-2 text-left w-64">
                      Service Provider Name
                    </th>
                    <th className="py-2.5 px-2 text-left w-40">LR No.</th>
                    <th className="py-2.5 px-2 text-right w-32">Amount</th>
                    <th className="py-2.5 px-2 text-center w-14">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                  {draftExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center">
                        <div className="flex flex-col items-center gap-2 text-slate-500">
                          <div className="w-10 h-10 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                            <ClipboardList className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-medium">
                            No data available
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    draftExpenses.map((exp, idx) => (
                      <tr key={exp.id}>
                        <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                        <td className="py-2 px-2">
                          <ThemeSelectDropdown
                            value={exp.particulars}
                            onChange={(val) =>
                              setDraftExpenses((prev) =>
                                prev.map((e) =>
                                  e.id === exp.id
                                    ? { ...e, particulars: val }
                                    : e
                                )
                              )
                            }
                            options={PARTICULAR_OPTIONS}
                            placeholder="Select Particular"
                            usePortal
                            className="w-full"
                            buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2 text-xs dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-1.5">
                            <ThemeSelectDropdown
                              value={exp.serviceProviderId || ""}
                              onChange={(val) => {
                                const p = parties.find((pt) => pt.id === val);
                                setDraftExpenses((prev) =>
                                  prev.map((e) =>
                                    e.id === exp.id
                                      ? {
                                          ...e,
                                          serviceProviderId: val || null,
                                          serviceProviderName:
                                            p?.partyName || "",
                                        }
                                      : e
                                  )
                                );
                              }}
                              options={partyOptions}
                              placeholder={
                                exp.particulars
                                  ? "Select Provider"
                                  : "Select Particular first"
                              }
                              searchable
                              usePortal
                              className="flex-1 min-w-0"
                              buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2 text-xs dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setLedgerTargetExpenseId(exp.id);
                                setLedgerOpen(true);
                              }}
                              title="Add Provider"
                              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#E7E0D2] bg-white text-[#B88728] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-[#E8C16D] cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={exp.lrNo}
                            onChange={(e) =>
                              setDraftExpenses((prev) =>
                                prev.map((r) =>
                                  r.id === exp.id
                                    ? { ...r, lrNo: e.target.value }
                                    : r
                                )
                              )
                            }
                            placeholder="Challan No"
                            className={cellInput}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            value={exp.amount ?? 0}
                            onFocus={(e) => {
                              if (e.currentTarget.value === "0") {
                                e.currentTarget.select();
                              }
                            }}
                            onChange={(e) =>
                              setDraftExpenses((prev) =>
                                prev.map((r) =>
                                  r.id === exp.id
                                    ? {
                                        ...r,
                                        amount: sanitizeNumInput(
                                          e.target.value
                                        ),
                                      }
                                    : r
                                )
                              )
                            }
                            className={`${cellInput} text-right`}
                          />
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftExpenses((prev) =>
                                prev.filter((r) => r.id !== exp.id)
                              )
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

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() =>
                  setDraftExpenses((prev) => [
                    ...prev,
                    {
                      id: makeRowId(),
                      particulars: "",
                      serviceProviderId: null,
                      serviceProviderName: "",
                      lrNo: "",
                      amount: 0,
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#E8C16D]/45 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExpenses(draftExpenses);
                    setAdditionalExpense(
                      draftExpenses.reduce(
                        (s, e) => s + Number(e.amount || 0),
                        0
                      )
                    );
                    setExpenseModalOpen(false);
                    toast.success("Additional expenses updated.");
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <LedgerBookModal
        isOpen={ledgerOpen}
        onClose={() => {
          setLedgerOpen(false);
          setLedgerTargetExpenseId(null);
        }}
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
          if (ledgerTargetExpenseId) {
            setDraftExpenses((prev) =>
              prev.map((e) =>
                e.id === ledgerTargetExpenseId
                  ? {
                      ...e,
                      serviceProviderId: createdParty.id,
                      serviceProviderName: createdParty.partyName,
                    }
                  : e
              )
            );
            setLedgerTargetExpenseId(null);
            setLedgerOpen(false);
            return;
          }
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
          setPartyGst(createdParty.gstin || "");
          setLedgerOpen(false);
          setPartyDrawerOpen(false);
        }}
      />
    </DashboardLayout>
  );
}
