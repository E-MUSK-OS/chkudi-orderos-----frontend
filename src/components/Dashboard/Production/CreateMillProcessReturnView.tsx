"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ClipboardList,
  Eye,
  ListChecks,
  Plus,
  RotateCw,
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
import {
  millProcessReturnService,
  type MPRExpenseRow,
  type MPRItemRow,
  type MPRMaterialOption,
  type MPROrderOption,
  type MPRPartyOption,
  type MPRTakaDetailRow,
  type MPRUserOption,
} from "./services/millProcessReturn.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const cellInput =
  "h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";

const PROCESS_OPTIONS = [
  { value: "Mill Process", label: "Mill Process" },
  { value: "Dyeing", label: "Dyeing" },
  { value: "Printing", label: "Printing" },
  { value: "Bleaching", label: "Bleaching" },
  { value: "Washing", label: "Washing" },
  { value: "Finishing", label: "Finishing" },
];

const PARTICULAR_OPTIONS = [
  { value: "Transport", label: "Transport" },
  { value: "Hamali", label: "Hamali" },
  { value: "Loading / Unloading", label: "Loading / Unloading" },
  { value: "Packing", label: "Packing" },
  { value: "Other", label: "Other" },
];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function toNum(v: string | number | undefined | null): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function makeEmptyItem(): MPRItemRow {
  return {
    id: `mpr-item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    designMaterial: "",
    materialName: "",
    mpoNo: "",
    stnNo: "",
    orderQty: 0,
    processName: "Mill Process",
    processRate: 0,
    pastRetQty: 0,
    pendingQty: 0,
    retQty: 0,
    conQty: 0,
    shortPercent: 0,
    rate: 0,
    unit: "MTR",
  };
}

function makeEmptyExpense(): MPRExpenseRow {
  return {
    id: `mpr-exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    particulars: "",
    serviceProviderId: null,
    serviceProviderName: "",
    lrNo: "",
    amount: 0,
  };
}

export default function CreateMillProcessReturnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [mprNo, setMprNo] = useState("");
  const [returnDate, setReturnDate] = useState(todayIso());
  const [partyChallanNo, setPartyChallanNo] = useState("");
  const [partyGatePassNo, setPartyGatePassNo] = useState("");

  const [parties, setParties] = useState<MPRPartyOption[]>([]);
  const [materials, setMaterials] = useState<MPRMaterialOption[]>([]);
  const [orders, setOrders] = useState<MPROrderOption[]>([]);
  const [users, setUsers] = useState<MPRUserOption[]>([]);

  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGst, setPartyGst] = useState("");

  const [items, setItems] = useState<MPRItemRow[]>([]);
  const [additionalExpenses, setAdditionalExpenses] = useState<MPRExpenseRow[]>([]);
  const [draftExpenses, setDraftExpenses] = useState<MPRExpenseRow[]>([]);

  const [remarks, setRemarks] = useState("");
  const [checkedBy, setCheckedBy] = useState("");
  const [preparedBy, setPreparedBy] = useState("");

  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [drawerOrderSearch, setDrawerOrderSearch] = useState("");
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [ledgerTargetExpenseId, setLedgerTargetExpenseId] = useState<string | null>(null);

  // Return Taka Detail Modal
  const [takaModalItemId, setTakaModalItemId] = useState<string | null>(null);
  const [draftTakas, setDraftTakas] = useState<MPRTakaDetailRow[]>([]);
  const [selectedTakaStns, setSelectedTakaStns] = useState<string[]>([]);
  const [showAddTakaRow, setShowAddTakaRow] = useState(false);
  const [newTakaStn, setNewTakaStn] = useState("");
  const [newTakaOriginalNo, setNewTakaOriginalNo] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await millProcessReturnService.getAll();
      setParties(data.parties || []);
      setMaterials(data.materials || []);
      setOrders(data.orders || []);
      setUsers(data.users || []);

      if (editId) {
        const existing = (data.records || []).find((r) => r.id === editId);
        if (!existing) {
          toast.error("Mill Process Return not found.");
          router.push("/dashboard/production/out-side/mill-process/return");
          return;
        }
        setMprNo(existing.mprNo);
        setReturnDate(
          existing.returnDate
            ? new Date(existing.returnDate).toISOString().slice(0, 10)
            : todayIso()
        );
        setPartyChallanNo(existing.partyChallanNo || "");
        setPartyGatePassNo(existing.partyGatePassNo || "");
        setSelectedPartyId(existing.partyId || "");
        setPartyName(existing.partyName || "");
        setPartyMobile(existing.partyMobile || "");
        setPartyAddress(existing.partyAddress || "");
        setPartyGst(existing.partyGst || "");
        setItems(Array.isArray(existing.items) ? existing.items : []);
        setAdditionalExpenses(
          Array.isArray(existing.additionalExpenses) ? existing.additionalExpenses : []
        );
        setRemarks(existing.remarks || "");
        setCheckedBy(existing.checkedBy || "");
        setPreparedBy(existing.preparedBy || data.preparedBy || "");
      } else {
        setMprNo(data.nextMprNo || "MPR/2026-2027/1");
        setPreparedBy(data.preparedBy || "");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load form data.");
    } finally {
      setLoading(false);
    }
  }, [editId, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load form data on mount.
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (loading || isEdit) return;
    const frame = window.requestAnimationFrame(() => {
      setPartyDrawerOpen(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loading, isEdit]);

  const partyOptions = useMemo(
    () => parties.map((p) => ({ value: p.id, label: p.partyName })),
    [parties]
  );

  const materialOptions = useMemo(
    () => materials.map((m) => ({ value: m.label, label: m.label })),
    [materials]
  );

  const mpoOptions = useMemo(
    () => orders.map((o) => ({ value: o.orderNo, label: o.orderNo })),
    [orders]
  );

  const handleSelectDesignMaterial = (rowId: string, selectedLabel: string) => {
    const mat = materials.find((m) => m.label === selectedLabel);
    setItems((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              designMaterial: selectedLabel,
              materialName: mat?.materialName || row.materialName || selectedLabel,
              unit: mat?.unit || row.unit || "Mtr",
            }
          : row
      )
    );
  };

  const handleSelectMpoNo = (rowId: string, orderNo: string) => {
    const order = orders.find((o) => o.orderNo === orderNo);
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        if (!order) return { ...row, mpoNo: orderNo };
        const matchedItem = (order.items || []).find(
          (i) =>
            row.designMaterial &&
            i.designMaterial?.toLowerCase() === row.designMaterial.toLowerCase()
        );
        const orderQty = toNum(matchedItem?.orderQty ?? order.orderQty);
        const pastRetQty = toNum(order.returnQty);
        const pendingQty = Math.max(0, orderQty - pastRetQty);
        return {
          ...row,
          mpoNo: orderNo,
          stnNo: matchedItem?.stnNo || order.orderStns || row.stnNo,
          processName: order.millProcess || row.processName || "Mill Process",
          orderQty,
          pastRetQty,
          pendingQty,
          unit: matchedItem?.unit || row.unit || "Mtr",
        };
      })
    );
  };

  const userOptions = useMemo(
    () => users.map((u) => ({ value: u.name, label: u.name })),
    [users]
  );

  const partyOrders = useMemo(() => {
    const q = drawerOrderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchParty =
        !selectedPartyId && !partyName
          ? true
          : (selectedPartyId && o.partyId === selectedPartyId) ||
            (partyName &&
              String(o.partyName || "").toLowerCase() === partyName.toLowerCase());
      if (!matchParty) return false;
      if (q) {
        const skus = (o.items || []).map((i) => i.designMaterial).join(" ");
        return `${o.orderNo} ${o.millProcess} ${skus}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [orders, selectedPartyId, partyName, drawerOrderSearch]);

  const handleSelectParty = (id: string) => {
    setSelectedPartyId(id);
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
    const opt: MPRPartyOption = {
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

    if (ledgerTargetExpenseId) {
      setDraftExpenses((prev) =>
        prev.map((e) =>
          e.id === ledgerTargetExpenseId
            ? { ...e, serviceProviderId: opt.id, serviceProviderName: opt.partyName }
            : e
        )
      );
      setLedgerTargetExpenseId(null);
    } else {
      setSelectedPartyId(opt.id);
      setPartyName(opt.partyName);
      setPartyMobile(opt.mobile);
      setPartyAddress(opt.address);
      setPartyGst(opt.gst);
    }
    setLedgerModalOpen(false);
    toast.success("Party added.");
  };

  const isOrderSelected = (orderNo: string) =>
    items.some((it) => it.mpoNo === orderNo);

  const toggleImportOrder = (order: MPROrderOption) => {
    if (isOrderSelected(order.orderNo)) {
      setItems((prev) => prev.filter((it) => it.mpoNo !== order.orderNo));
      return;
    }
    const orderItems = Array.isArray(order.items) ? order.items : [];
    const imported: MPRItemRow[] = orderItems.map((it, idx) => {
      const cons = (order.consumptionDetails || []).find(
        (c) =>
          c.designMaterial?.toLowerCase() === it.designMaterial?.toLowerCase()
      );
      const orderQty = toNum(it.orderQty);
      const pastRetQty = 0;
      return {
        id: `mpr-item-${order.orderNo}-${idx}-${Date.now()}`,
        designMaterial: it.designMaterial || "",
        materialName: cons?.materialName || it.designMaterial || "",
        mpoNo: order.orderNo,
        stnNo: it.stnNo || order.orderStns || "",
        orderQty,
        processName: order.millProcess || "Mill Process",
        processRate: 0,
        pastRetQty,
        pendingQty: Math.max(0, orderQty - pastRetQty),
        retQty: 0,
        conQty: 0,
        shortPercent: 0,
        rate: 0,
        unit: it.unit || "MTR",
      };
    });
    if (!imported.length) {
      toast.error("No items found in this order.");
      return;
    }
    setItems((prev) => [...prev, ...imported]);
    toast.success(`Imported ${order.orderNo}`);
  };

  const updateItem = <K extends keyof MPRItemRow>(
    id: string,
    key: K,
    value: MPRItemRow[K]
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, [key]: value };
        const ret = toNum(next.retQty);
        const con = toNum(next.conQty);
        next.shortPercent =
          con > 0 ? Number(((Math.max(0, con - ret) / con) * 100).toFixed(2)) : 0;
        if (key === "processRate" || key === "retQty") {
          next.rate = ret > 0 ? toNum(next.processRate) : 0;
        }
        return next;
      })
    );
  };

  const totalRetQty = useMemo(
    () => items.reduce((s, it) => s + Number(it.retQty || 0), 0),
    [items]
  );
  const totalConQty = useMemo(
    () => items.reduce((s, it) => s + Number(it.conQty || 0), 0),
    [items]
  );
  const avgShortPercent = useMemo(
    () =>
      items.length
        ? items.reduce((s, it) => s + Number(it.shortPercent || 0), 0) / items.length
        : 0,
    [items]
  );
  const avgRate = useMemo(
    () =>
      items.length
        ? items.reduce((s, it) => s + Number(it.rate || 0), 0) / items.length
        : 0,
    [items]
  );
  const totalAdditionalExpense = useMemo(
    () => additionalExpenses.reduce((s, e) => s + Number(e.amount || 0), 0),
    [additionalExpenses]
  );

  const openExpenseModal = () => {
    setDraftExpenses(
      additionalExpenses.length > 0 ? [...additionalExpenses] : []
    );
    setExpenseModalOpen(true);
  };

  const saveExpenseModal = () => {
    setAdditionalExpenses(draftExpenses);
    setExpenseModalOpen(false);
    toast.success("Additional expenses updated.");
  };

  const activeTakaItem = useMemo(
    () => items.find((i) => i.id === takaModalItemId) || null,
    [items, takaModalItemId]
  );

  const activeTakaStnList = useMemo(() => {
    if (!activeTakaItem) return [];
    const fromRow = String(activeTakaItem.stnNo || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const fromTakas = draftTakas.map((t) => t.stnNo).filter(Boolean);
    return Array.from(new Set([...fromRow, ...fromTakas]));
  }, [activeTakaItem, draftTakas]);

  const openTakaModal = (row: MPRItemRow) => {
    const existing = Array.isArray(row.takaDetails) ? row.takaDetails : [];
    setTakaModalItemId(row.id);
    setDraftTakas(existing);
    setSelectedTakaStns(
      Array.from(new Set(existing.map((t) => t.stnNo).filter(Boolean)))
    );
    setShowAddTakaRow(false);
    setNewTakaStn(
      String(row.stnNo || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)[0] || ""
    );
    setNewTakaOriginalNo("");
  };

  const makeTakaRow = (stnNo: string, originalTakaNo: string): MPRTakaDetailRow => {
    const baseRate = toNum(activeTakaItem?.processRate);
    return {
      id: `mpr-taka-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      stnNo,
      originalTakaNo,
      pendingIssueQty: toNum(activeTakaItem?.pendingQty),
      baseRate,
      designSku: activeTakaItem?.designMaterial || "",
      width: "0",
      gsm: "0",
      returnQty: 0,
      pendingQty: toNum(activeTakaItem?.pendingQty),
      shortQty: 0,
      shortPercent: 0,
      finalRate: baseRate,
    };
  };

  const toggleTakaStn = (stn: string) => {
    if (selectedTakaStns.includes(stn)) {
      setSelectedTakaStns((prev) => prev.filter((s) => s !== stn));
      setDraftTakas((prev) => prev.filter((t) => t.stnNo !== stn));
    } else {
      setSelectedTakaStns((prev) => [...prev, stn]);
      setDraftTakas((prev) => [...prev, makeTakaRow(stn, "1")]);
    }
  };

  const addInlineTaka = () => {
    const stn = newTakaStn.trim();
    const orig = newTakaOriginalNo.trim() || String(draftTakas.length + 1);
    if (!stn) {
      toast.error("Enter or select an STN No.");
      return;
    }
    setDraftTakas((prev) => [...prev, makeTakaRow(stn, orig)]);
    if (!selectedTakaStns.includes(stn)) {
      setSelectedTakaStns((prev) => [...prev, stn]);
    }
    setShowAddTakaRow(false);
    setNewTakaOriginalNo("");
  };

  const updateTakaRow = <K extends keyof MPRTakaDetailRow>(
    id: string,
    key: K,
    value: MPRTakaDetailRow[K]
  ) => {
    setDraftTakas((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, [key]: value };
        const issue = toNum(next.pendingIssueQty);
        const ret = toNum(next.returnQty);
        next.pendingQty = Number(Math.max(0, issue - ret).toFixed(2));
        next.shortQty = Number(Math.max(0, issue - ret).toFixed(2));
        next.shortPercent =
          issue > 0 ? Number(((next.shortQty / issue) * 100).toFixed(2)) : 0;
        return next;
      })
    );
  };

  const takaSummary = useMemo(() => {
    const count = draftTakas.length;
    const issueSum = draftTakas.reduce((s, t) => s + toNum(t.pendingIssueQty), 0);
    const retSum = draftTakas.reduce((s, t) => s + toNum(t.returnQty), 0);
    const shortSum = draftTakas.reduce((s, t) => s + toNum(t.shortQty), 0);
    const retPct = issueSum > 0 ? (retSum / issueSum) * 100 : 0;
    const shortPct = issueSum > 0 ? (shortSum / issueSum) * 100 : 0;
    return { count, issueSum, retSum, shortSum, retPct, shortPct };
  }, [draftTakas]);

  const saveTakaModal = () => {
    if (!takaModalItemId) return;
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== takaModalItemId) return row;
        const hasTakas = draftTakas.length > 0;
        const retQty = hasTakas ? Number(takaSummary.retSum.toFixed(2)) : row.retQty;
        const conQty = hasTakas ? Number(takaSummary.issueSum.toFixed(2)) : row.conQty;
        const shortPercent =
          conQty > 0
            ? Number(((Math.max(0, conQty - retQty) / conQty) * 100).toFixed(2))
            : 0;
        return {
          ...row,
          takaDetails: draftTakas,
          retQty,
          conQty,
          shortPercent,
        };
      })
    );
    setTakaModalItemId(null);
    toast.success("Return taka details saved.");
  };

  const handleSave = async () => {
    if (!partyName.trim()) {
      toast.error("Select a party before saving.");
      setPartyDrawerOpen(true);
      return;
    }
    if (!items.length) {
      toast.error("Add at least one return item before saving.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        mprNo,
        returnDate,
        partyId: selectedPartyId || null,
        partyName,
        partyMobile,
        partyAddress,
        partyGst,
        partyChallanNo,
        partyGatePassNo,
        items,
        additionalExpenses,
        remarks,
        checkedBy,
        preparedBy,
      };
      if (isEdit) {
        await millProcessReturnService.update(editId, payload);
        toast.success("Mill Process Return updated.");
      } else {
        await millProcessReturnService.create(payload);
        toast.success("Mill Process Return saved.");
      }
      router.push("/dashboard/production/out-side/mill-process/return");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save return.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Return [ Mill Process ]">
      <div className="h-[calc(100dvh-140px)] min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Header Card */}
        <div
          className={`${panel} shrink-0 px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <RotateCw className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {isEdit ? "Edit " : ""}Return [ Mill Process ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Mill Process Return
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/out-side/mill-process/return")
              }
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-[#F4D37C]/30 bg-[#FAF8F3] dark:bg-[#1A160D] text-xs font-semibold text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to List
            </button>
            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-bold text-slate-800 dark:text-[#F4D37C]">
              {mprNo || "MPR/2026-2027/0"}
            </span>
            <div className="w-40">
              <DatePicker
                allowInput
                value={returnDate}
                onChange={(_, str) => setReturnDate(str || todayIso())}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Sub-header Bar */}
        <div
          className={`${panel} shrink-0 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-700 dark:text-slate-200">
            <label className="flex items-center gap-2">
              <span className="whitespace-nowrap">Party Challan No</span>
              <input
                type="text"
                value={partyChallanNo}
                onChange={(e) => setPartyChallanNo(e.target.value)}
                placeholder="Party Challan No"
                className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="whitespace-nowrap">Party Gate Pass No.</span>
              <input
                type="text"
                value={partyGatePassNo}
                onChange={(e) => setPartyGatePassNo(e.target.value)}
                placeholder="Party Gate Pass No."
                className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => setPartyDrawerOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{partyName || "Select Party"}</span>
          </button>
        </div>

        {loading ? (
          <div className={`${panel} py-16 text-center text-xs text-slate-500`}>
            Loading form data...
          </div>
        ) : (
          <div className="relative overflow-x-clip flex-1 min-h-0 flex flex-col gap-3">
            {/* Return Material Detail Card */}
            <div className={`${panel} overflow-hidden flex-1 min-h-0 flex flex-col`}>
              <div className="shrink-0 px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Return Material Detail.
                </h2>
              </div>

              <div className="overflow-auto flex-1 min-h-0">
                <table className="w-full min-w-[1320px] text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs lg:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-2.5 px-2.5 text-left w-10">No.</th>
                      <th className="py-2.5 px-2.5 text-left w-48">
                        Design &amp; Material Name.
                      </th>
                      <th className="py-2.5 px-2.5 text-left w-40">
                        MPO No &amp; Order Qty.
                      </th>
                      <th className="py-2.5 px-2.5 text-left w-32">Process Name.</th>
                      <th className="py-2.5 px-2.5 text-right w-24">Process Rate.</th>
                      <th className="py-2.5 px-2.5 text-right w-24">Past Ret. Qty.</th>
                      <th className="py-2.5 px-2.5 text-right w-24">Pending Qty.</th>
                      <th className="py-2.5 px-2 text-center w-14">Detail.</th>
                      <th className="py-2.5 px-2.5 text-right w-24">Ret. Qty.</th>
                      <th className="py-2.5 px-2.5 text-right w-24">Con. Qty</th>
                      <th className="py-2.5 px-2.5 text-right w-24">Short Per(%).</th>
                      <th className="py-2.5 px-2.5 text-right w-24">Rate.</th>
                      <th className="py-2.5 px-2 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={13} className="py-14 text-center">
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
                        <tr key={row.id} className="align-top">
                          <td className="pt-2.5 pb-2 px-2.5 text-slate-500 leading-8">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2">
                            <ThemeSelectDropdown
                              value={row.designMaterial}
                              onChange={(val) => handleSelectDesignMaterial(row.id, val)}
                              options={materialOptions}
                              placeholder="Select..."
                              searchable
                              searchPlaceholder="Search select..."
                              usePortal
                              className="w-full"
                              buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                            />
                            <div className="mt-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate">
                              {row.materialName || "—"}
                            </div>
                          </td>
                          <td className="py-2 px-2">
                            <ThemeSelectDropdown
                              value={row.mpoNo}
                              onChange={(val) => handleSelectMpoNo(row.id, val)}
                              options={mpoOptions}
                              placeholder="Select MPO No"
                              searchable
                              searchPlaceholder="Search MPO..."
                              usePortal
                              className="w-full"
                              buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                            />
                            <div className="mt-1 text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                              {fmtQty(row.orderQty)} {row.unit}
                            </div>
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
                          <td className="py-2 px-2.5 text-right tabular-nums">
                            <div className="font-bold">{row.pastRetQty || 0}</div>
                            <div className="text-[9px] text-slate-400 uppercase">
                              {row.unit}
                            </div>
                          </td>
                          <td className="py-2 px-2.5 text-right tabular-nums">
                            <div className="font-bold">{row.pendingQty || 0}</div>
                            <div className="text-[9px] text-slate-400 uppercase">
                              {row.unit}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => openTakaModal(row)}
                              title="Return Taka Detail"
                              className={`w-7 h-7 rounded-lg border inline-flex items-center justify-center cursor-pointer ${
                                (row.takaDetails?.length || 0) > 0
                                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                                  : "border-rose-500/40 bg-rose-500/10 text-rose-400"
                              }`}
                            >
                              <ListChecks className="w-3.5 h-3.5" />
                            </button>
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.retQty ?? 0}
                              onFocus={(e) => {
                                if (e.currentTarget.value === "0") e.currentTarget.select();
                              }}
                              onChange={(e) =>
                                updateItem(
                                  row.id,
                                  "retQty",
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
                              value={row.conQty ?? 0}
                              onFocus={(e) => {
                                if (e.currentTarget.value === "0") e.currentTarget.select();
                              }}
                              onChange={(e) =>
                                updateItem(
                                  row.id,
                                  "conQty",
                                  toNum(e.target.value.replace(/^0+(?=\d)/, ""))
                                )
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="py-2 px-2.5 text-right font-semibold tabular-nums leading-8 whitespace-nowrap">
                            {Number(row.shortPercent || 0).toFixed(2)} %
                          </td>
                          <td className="py-2 px-2.5 text-right font-semibold tabular-nums leading-8 whitespace-nowrap">
                            ₹ {fmtQty(row.rate)}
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

              {/* Totals Row pinned directly above Add / Additional Expense bar */}
              <div className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-t border-[#E7E0D2] dark:border-white/[0.08] px-3 py-2 text-xs font-bold text-slate-900 dark:text-white flex flex-wrap items-center justify-between gap-4">
                <span>Total. {items.length}</span>
                <div className="flex flex-wrap items-center gap-6 tabular-nums">
                  <span className="min-w-[60px] text-right">{fmtQty(totalRetQty)}</span>
                  <span className="min-w-[60px] text-right">{fmtQty(totalConQty)}</span>
                  <span className="whitespace-nowrap">
                    <span className="text-[9px] text-slate-400 mr-1">AVG.</span>
                    {avgShortPercent.toFixed(2)}%
                  </span>
                  <span className="whitespace-nowrap pr-8">
                    <span className="text-[9px] text-slate-400 mr-1">AVG.</span>₹{" "}
                    {fmtQty(avgRate)}
                  </span>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={isEdit}
                  onClick={() => {
                    if (isEdit) return;
                    setItems((prev) => [...prev, makeEmptyItem()]);
                  }}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-[#F4D37C]/50 bg-[#F4D37C]/15 text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#F4D37C]/15"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>

                <div className="flex items-center gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={openExpenseModal}
                    className="text-[#8C6D1F] dark:text-[#F4D37C] hover:underline cursor-pointer"
                  >
                    Additional Expense.
                  </button>
                  <button
                    type="button"
                    onClick={openExpenseModal}
                    className="h-8 w-28 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-2.5 text-right font-bold tabular-nums cursor-pointer"
                  >
                    {fmtQty(totalAdditionalExpense)}
                  </button>
                </div>
              </div>
            </div>

            {/* Footer Bar */}
            <div
              className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
            >
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Remarks.
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Write remarks"
                    className="h-9 w-56 sm:w-72 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span className="whitespace-nowrap">Checked By</span>
                  <div className="w-36">
                    <ThemeSelectDropdown
                      value={checkedBy}
                      onChange={setCheckedBy}
                      options={userOptions}
                      placeholder="Select ..."
                      searchable
                      usePortal
                      className="w-full"
                      buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Prepared By.
                  <input
                    type="text"
                    value={preparedBy}
                    onChange={(e) => setPreparedBy(e.target.value)}
                    className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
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
                      onClick={() => {
                        setLedgerTargetExpenseId(null);
                        setLedgerModalOpen(true);
                      }}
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

                {/* Linked MPO Orders Table */}
                {partyName && (
                  <div className="rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] dark:border-white/[0.08] dark:bg-[#121620] overflow-hidden">
                    <div className="p-3 border-b border-[#E7E0D2] dark:border-white/[0.08] flex justify-end">
                      <div className="relative w-48">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={drawerOrderSearch}
                          onChange={(e) => setDrawerOrderSearch(e.target.value)}
                          placeholder="Global search..."
                          className="h-8 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                        />
                      </div>
                    </div>
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] text-[10px] font-bold uppercase text-[#6A4D1D] dark:text-[#E8C16D]">
                          <th className="py-2 px-3 text-left w-10">No.</th>
                          <th className="py-2 px-2 text-center w-14">Select.</th>
                          <th className="py-2 px-2 text-left">MPO No. / Process</th>
                          <th className="py-2 px-2 text-left">Material SKU</th>
                          <th className="py-2 px-3 text-right">Qty.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                        {partyOrders.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-slate-500">
                              No Mill Process Orders found for this party
                            </td>
                          </tr>
                        ) : (
                          partyOrders.map((order, idx) => {
                            const selected = isOrderSelected(order.orderNo);
                            return (
                              <tr key={order.id}>
                                <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                                <td className="py-2.5 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => toggleImportOrder(order)}
                                    className="cursor-pointer inline-flex items-center justify-center"
                                  >
                                    {selected ? (
                                      <CheckCircle2 className="w-5 h-5 text-[#E8C16D]" />
                                    ) : (
                                      <Circle className="w-5 h-5 text-slate-400" />
                                    )}
                                  </button>
                                </td>
                                <td className="py-2.5 px-2">
                                  <div className="font-bold text-slate-900 dark:text-white">
                                    {order.orderNo}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {order.millProcess}
                                  </div>
                                </td>
                                <td className="py-2.5 px-2">
                                  {(order.items || []).map((it, i) => (
                                    <div key={i} className="text-[11px]">
                                      • {it.designMaterial}
                                    </div>
                                  ))}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                                  {fmtQty(order.orderQty)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>

      {/* Return Taka Detail Modal */}
      {takaModalItemId && activeTakaItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-[92vw] xl:max-w-[1400px] rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Return Taka Detail
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Select STNs and enter return taka details.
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

            {/* STN Checkboxes Bar */}
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3.5 py-2.5 flex flex-wrap items-center gap-4 text-xs">
              {activeTakaStnList.length === 0 ? (
                <span className="text-slate-500">
                  No STNs linked — use &apos;Add Taka&apos; below to enter details.
                </span>
              ) : (
                activeTakaStnList.map((stn) => (
                  <label
                    key={stn}
                    className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedTakaStns.includes(stn)}
                      onChange={() => toggleTakaStn(stn)}
                      className="rounded border-slate-300 dark:border-white/20 accent-[#E8C16D]"
                    />
                    {stn}
                  </label>
                ))
              )}
            </div>

            {/* Grouped Issue / Return Taka Table */}
            <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto">
              <table className="w-full min-w-[1040px] text-xs border-collapse">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                    <th colSpan={4} className="py-2 px-2 text-center border-r border-[#F5E6BE] dark:border-white/[0.08]">
                      Issue Taka
                    </th>
                    <th colSpan={7} className="py-2 px-2 text-center border-r border-[#F5E6BE] dark:border-white/[0.08]">
                      Return Taka
                    </th>
                    <th colSpan={2} className="py-2 px-2" />
                  </tr>
                  <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11]/80 border-b border-[#F5E6BE] dark:border-white/[0.08] text-[10px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="py-2 px-2 text-left">STN No.</th>
                    <th className="py-2 px-2 text-left">Original Taka No.</th>
                    <th className="py-2 px-2 text-right">Pending Issue Qty</th>
                    <th className="py-2 px-2 text-right border-r border-[#F5E6BE] dark:border-white/[0.08]">
                      Base Rate
                    </th>
                    <th className="py-2 px-2 text-left">Design SKU</th>
                    <th className="py-2 px-2 text-right w-16">Width</th>
                    <th className="py-2 px-2 text-right w-16">GSM</th>
                    <th className="py-2 px-2 text-right w-20">Return Qty</th>
                    <th className="py-2 px-2 text-right w-20">Pending Qty</th>
                    <th className="py-2 px-2 text-right w-20">Short Qty</th>
                    <th className="py-2 px-2 text-right w-16 border-r border-[#F5E6BE] dark:border-white/[0.08]">
                      Short %
                    </th>
                    <th className="py-2 px-2 text-right w-20">Final Rate</th>
                    <th className="py-2 px-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                  {draftTakas.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="py-10 text-center text-slate-500">
                        Check an STN above to auto-populate takas, or use &apos;Add Taka&apos; below.
                      </td>
                    </tr>
                  ) : (
                    draftTakas.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2 px-2 font-medium whitespace-nowrap">{t.stnNo}</td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={t.originalTakaNo}
                            onChange={(e) =>
                              updateTakaRow(t.id, "originalTakaNo", e.target.value)
                            }
                            className={cellInput}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            value={t.pendingIssueQty ?? 0}
                            onFocus={(e) => {
                              if (e.currentTarget.value === "0") e.currentTarget.select();
                            }}
                            onChange={(e) =>
                              updateTakaRow(
                                t.id,
                                "pendingIssueQty",
                                toNum(e.target.value.replace(/^0+(?=\d)/, ""))
                              )
                            }
                            className={`${cellInput} text-right`}
                          />
                        </td>
                        <td className="py-2 px-2 border-r border-[#E7E0D2] dark:border-white/[0.08]">
                          <input
                            type="number"
                            min={0}
                            value={t.baseRate ?? 0}
                            onFocus={(e) => {
                              if (e.currentTarget.value === "0") e.currentTarget.select();
                            }}
                            onChange={(e) =>
                              updateTakaRow(
                                t.id,
                                "baseRate",
                                toNum(e.target.value.replace(/^0+(?=\d)/, ""))
                              )
                            }
                            className={`${cellInput} text-right`}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={t.designSku}
                            onChange={(e) => updateTakaRow(t.id, "designSku", e.target.value)}
                            className={cellInput}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={t.width}
                            onChange={(e) => updateTakaRow(t.id, "width", e.target.value)}
                            className={`${cellInput} text-right`}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={t.gsm}
                            onChange={(e) => updateTakaRow(t.id, "gsm", e.target.value)}
                            className={`${cellInput} text-right`}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            value={t.returnQty ?? 0}
                            onFocus={(e) => {
                              if (e.currentTarget.value === "0") e.currentTarget.select();
                            }}
                            onChange={(e) =>
                              updateTakaRow(
                                t.id,
                                "returnQty",
                                toNum(e.target.value.replace(/^0+(?=\d)/, ""))
                              )
                            }
                            className={`${cellInput} text-right font-bold`}
                          />
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums">
                          {fmtQty(t.pendingQty)}
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums text-rose-500 font-semibold">
                          {fmtQty(t.shortQty)}
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums border-r border-[#E7E0D2] dark:border-white/[0.08]">
                          {Number(t.shortPercent || 0).toFixed(2)}%
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            value={t.finalRate ?? 0}
                            onFocus={(e) => {
                              if (e.currentTarget.value === "0") e.currentTarget.select();
                            }}
                            onChange={(e) =>
                              updateTakaRow(
                                t.id,
                                "finalRate",
                                toNum(e.target.value.replace(/^0+(?=\d)/, ""))
                              )
                            }
                            className={`${cellInput} text-right`}
                          />
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftTakas((prev) => prev.filter((r) => r.id !== t.id))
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

              {/* Inline Add Taka Row */}
              {showAddTakaRow && (
                <div className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3 py-2.5 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newTakaStn}
                    onChange={(e) => setNewTakaStn(e.target.value)}
                    placeholder="STN No."
                    className="h-8 w-44 rounded-lg border border-[#E7E0D2] bg-white px-2.5 text-xs dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                  <input
                    type="text"
                    value={newTakaOriginalNo}
                    onChange={(e) => setNewTakaOriginalNo(e.target.value)}
                    placeholder="Original Taka No."
                    className="h-8 w-48 rounded-lg border border-[#E7E0D2] bg-white px-2.5 text-xs dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={addInlineTaka}
                    className="h-8 px-4 rounded-lg bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddTakaRow(false)}
                    className="h-8 px-4 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* Summary Bar */}
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-4 py-2 text-xs flex flex-wrap items-center gap-5 text-slate-600 dark:text-slate-300">
              <span>
                Takas{" "}
                <strong className="text-slate-900 dark:text-white">
                  {takaSummary.count}
                </strong>
              </span>
              <span className="border-l border-[#E7E0D2] dark:border-white/[0.1] pl-4">
                Pending Issue Qty{" "}
                <strong className="text-slate-900 dark:text-white tabular-nums">
                  {fmtQty(takaSummary.issueSum)}
                </strong>
              </span>
              <span className="border-l border-[#E7E0D2] dark:border-white/[0.1] pl-4">
                Return{" "}
                <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {fmtQty(takaSummary.retSum)}
                </strong>{" "}
                ({takaSummary.retPct.toFixed(0)}%)
              </span>
              <span className="border-l border-[#E7E0D2] dark:border-white/[0.1] pl-4">
                Short{" "}
                <strong className="text-rose-500 tabular-nums">
                  {fmtQty(takaSummary.shortSum)}
                </strong>{" "}
                ({takaSummary.shortPct.toFixed(0)}%)
              </span>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowAddTakaRow((s) => !s)}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#F4D37C]/50 bg-[#F4D37C]/15 text-[#8C6D1F] dark:text-[#F4D37C] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Taka
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTakaModalItemId(null)}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close
                </button>
                <button
                  type="button"
                  onClick={saveTakaModal}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold cursor-pointer"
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
                  Manage additional expenses for this mill process return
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
                    <th className="py-2.5 px-2 text-left w-64">Service Provider Name</th>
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
                          <span className="text-xs font-medium">No data available</span>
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
                                  e.id === exp.id ? { ...e, particulars: val } : e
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
                                          serviceProviderName: p?.partyName || "",
                                        }
                                      : e
                                  )
                                );
                              }}
                              options={partyOptions}
                              placeholder="Select Provider"
                              searchable
                              usePortal
                              className="flex-1 min-w-0"
                              buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2 text-xs dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setLedgerTargetExpenseId(exp.id);
                                setLedgerModalOpen(true);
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
                                  r.id === exp.id ? { ...r, lrNo: e.target.value } : r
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
                              if (e.currentTarget.value === "0") e.currentTarget.select();
                            }}
                            onChange={(e) =>
                              setDraftExpenses((prev) =>
                                prev.map((r) =>
                                  r.id === exp.id
                                    ? {
                                        ...r,
                                        amount: toNum(
                                          e.target.value.replace(/^0+(?=\d)/, "")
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

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setDraftExpenses((prev) => [...prev, makeEmptyExpense()])}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#F4D37C]/50 bg-[#F4D37C]/15 text-[#8C6D1F] dark:text-[#F4D37C] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close
                </button>
                <button
                  type="button"
                  onClick={saveExpenseModal}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {ledgerModalOpen && (
        <LedgerBookModal
          isOpen={ledgerModalOpen}
          onClose={() => {
            setLedgerModalOpen(false);
            setLedgerTargetExpenseId(null);
          }}
          onPartyCreated={handlePartyCreated}
        />
      )}
    </DashboardLayout>
  );
}
