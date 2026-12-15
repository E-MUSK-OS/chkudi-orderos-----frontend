"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  ListChecks,
  PackageX,
  Plus,
  Save,
  Search,
  Shirt,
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
  inHouseJobWorkReturnService,
  type IHJWRBatchRow,
  type IHJWRBundleRow,
  type IHJWRItemRow,
  type IHJWRLayerReturnSource,
  type IHJWRPartyOption,
  type IHJWRPendingOrder,
  type IHJWRUserOption,
} from "./services/inHouseJobWorkReturn.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const cellInput =
  "h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";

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

function makeEmptyItem(): IHJWRItemRow {
  return {
    id: `ret-item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    size: "",
    orderQty: 0,
    pendingQty: 0,
    detail: "",
    noOfItems: 1,
    receivedQty: 0,
    shortQty: 0,
    rate: 0,
    amount: 0,
  };
}

export default function CreateInHouseJobWorkReturnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [returnNo, setReturnNo] = useState("");
  const [returnDate, setReturnDate] = useState(todayIso());
  const [entryMode, setEntryMode] = useState<"Manual" | "Auto">("Manual");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderNo, setOrderNo] = useState("");
  const [designSku, setDesignSku] = useState("");

  const [parties, setParties] = useState<IHJWRPartyOption[]>([]);
  const [orders, setOrders] = useState<IHJWRPendingOrder[]>([]);
  const [layerReturns, setLayerReturns] = useState<IHJWRLayerReturnSource[]>([]);
  const [users, setUsers] = useState<IHJWRUserOption[]>([]);

  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");

  const [batches, setBatches] = useState<IHJWRBatchRow[]>([]);
  const [items, setItems] = useState<IHJWRItemRow[]>([]);

  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");
  const [jobWorkStatus, setJobWorkStatus] = useState("Open");

  // Drawer & modals
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [activeBatchConfig, setActiveBatchConfig] = useState<IHJWRBatchRow | null>(null);
  const [editingDetailItemId, setEditingDetailItemId] = useState<string | null>(null);
  const [bundleDrafts, setBundleDrafts] = useState<IHJWRBundleRow[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await inHouseJobWorkReturnService.getAll();
      setParties(data.parties || []);
      setOrders(data.orders || []);
      setLayerReturns(data.layerReturns || []);
      setUsers(data.users || []);

      if (editId) {
        const existing = (data.records || []).find((r) => r.id === editId);
        if (!existing) {
          toast.error("Job Work Return record not found.");
          router.push("/dashboard/production/in-house/job-work/return");
          return;
        }
        setReturnNo(existing.returnNo);
        setReturnDate(
          existing.returnDate
            ? new Date(existing.returnDate).toISOString().slice(0, 10)
            : todayIso()
        );
        setEntryMode(existing.entryMode === "Auto" ? "Auto" : "Manual");
        setJobWorkStatus(existing.status || "Open");
        setOrderId(existing.orderId || null);
        setOrderNo(existing.orderNo || "");
        setDesignSku(existing.designSku || "");
        setSelectedPartyId(existing.partyId || "");
        setPartyName(existing.partyName || "");
        setPartyMobile(existing.partyMobile || "");
        setPartyAddress(existing.partyAddress || "");
        setBatches(Array.isArray(existing.batches) ? existing.batches : []);
        setItems(Array.isArray(existing.items) ? existing.items : []);
        setRemarks(existing.remarks || "");
        setPreparedBy(existing.preparedBy || data.preparedBy || "");
        setCheckedBy(existing.checkedBy || "");
      } else {
        setReturnNo(data.nextReturnNo || "IHJWR/2026-2027/1");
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

  const userOptions = useMemo(
    () =>
      users.map((u) => ({
        value: u.name,
        label: u.username && u.username !== u.name ? `${u.name} (${u.username})` : u.name,
      })),
    [users]
  );

  const handleSelectParty = (id: string) => {
    setSelectedPartyId(id);
    const found = parties.find((p) => p.id === id);
    if (found) {
      setPartyName(found.partyName);
      setPartyMobile(found.mobile || "");
      setPartyAddress(found.address || "");
    } else {
      setPartyName("");
      setPartyMobile("");
      setPartyAddress("");
    }
    setOrderId(null);
    setOrderNo("");
    setDesignSku("");
    setBatches([]);
    setItems([]);
  };

  const handlePartyCreated = (newParty: Party) => {
    const opt: IHJWRPartyOption = {
      id: newParty.id || `party-${Date.now()}`,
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
    };
    setParties((prev) => [opt, ...prev]);
    setSelectedPartyId(opt.id);
    setPartyName(opt.partyName);
    setPartyMobile(opt.mobile);
    setPartyAddress(opt.address);
    setLedgerModalOpen(false);
    toast.success("Party added.");
  };

  const partyOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (selectedPartyId && o.partyId && o.partyId !== selectedPartyId) return false;
      if (!selectedPartyId && partyName && o.partyName !== partyName) return false;
      if (q) {
        const skus = (o.items || []).map((i) => i.designSku).join(" ");
        const hay = `${o.orderNo} ${skus} ${o.partyName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, selectedPartyId, partyName, orderSearch]);

  const handleSelectOrder = (ord: IHJWRPendingOrder) => {
    setOrderId(ord.id);
    setOrderNo(ord.orderNo);
    const skus = (ord.items || [])
      .map((it) => it.designSku)
      .filter(Boolean)
      .join(", ");
    setDesignSku(skus);

    if (ord.partyId && !selectedPartyId) {
      setSelectedPartyId(ord.partyId);
      setPartyName(ord.partyName || "");
    }

    // Load matching batches from Layer & Material Return
    const matchingLayers = layerReturns.filter(
      (lr) => lr.orderId === ord.id || (ord.orderNo && lr.orderNo === ord.orderNo)
    );
    const nextBatches: IHJWRBatchRow[] = [];
    for (const lr of matchingLayers) {
      (lr.layers || []).forEach((l, idx) => {
        const takaCount = String(l.takaNo || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean).length;
        nextBatches.push({
          id: l.id || `batch-${lr.id}-${idx}`,
          selected: true,
          batchNo: l.batchNo || String(idx + 1),
          date: fmtDate(lr.returnDate),
          noOfTaka: takaCount,
          noOfLayer: Number(l.layerCount || 0),
          layerPerPcs: Number(l.pcsPerLayer || 0),
          layerConfig: l.materialName || "",
          cutQty: Number(l.totalPcs || 0),
        });
      });
    }
    setBatches(nextBatches);

    // Map order items to return detail rows
    const nextItems: IHJWRItemRow[] = (ord.items || []).map((it, idx) => ({
      id: it.id || `ret-item-${idx}-${Date.now()}`,
      size: it.designSku || "",
      orderQty: Number(it.orderQty || 0),
      pendingQty: Number(it.orderQty || 0),
      detail: "",
      noOfItems: 1,
      receivedQty: 0,
      shortQty: 0,
      rate: Number(it.rate || 0),
      amount: 0,
    }));
    setItems(nextItems.length > 0 ? nextItems : [makeEmptyItem()]);
    setPartyDrawerOpen(false);
    toast.success(`Selected order ${ord.orderNo}`);
  };

  const updateItemField = <K extends keyof IHJWRItemRow>(
    id: string,
    key: K,
    value: IHJWRItemRow[K]
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, [key]: value };
        const orderQty = toNum(updated.orderQty);
        const receivedQty = toNum(updated.receivedQty);
        const shortQty = toNum(updated.shortQty);
        const rate = toNum(updated.rate);
        updated.pendingQty = Number(
          Math.max(0, orderQty - receivedQty - shortQty).toFixed(2)
        );
        updated.amount = Number((receivedQty * rate).toFixed(2));
        return updated;
      })
    );
  };

  const totals = useMemo(
    () =>
      items.reduce(
        (acc, it) => ({
          orderQty: acc.orderQty + Number(it.orderQty || 0),
          pendingQty: acc.pendingQty + Number(it.pendingQty || 0),
          noOfItems: acc.noOfItems + Number(it.noOfItems || 0),
          receivedQty: acc.receivedQty + Number(it.receivedQty || 0),
          shortQty: acc.shortQty + Number(it.shortQty || 0),
          amount: acc.amount + Number(it.amount || 0),
        }),
        {
          orderQty: 0,
          pendingQty: 0,
          noOfItems: 0,
          receivedQty: 0,
          shortQty: 0,
          amount: 0,
        }
      ),
    [items]
  );

  const makeEmptyBundle = (): IHJWRBundleRow => ({
    id: `bundle-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    noOfBundle: 0,
    pcsPerBundle: 0,
    totalQty: 0,
    shortQty: 0,
  });

  const openBundleModal = (item: IHJWRItemRow) => {
    setEditingDetailItemId(item.id);
    setBundleDrafts(
      Array.isArray(item.bundleDetails) && item.bundleDetails.length > 0
        ? item.bundleDetails.map((b) => ({ ...b }))
        : [makeEmptyBundle()]
    );
  };

  const handleUpdateBundle = <K extends keyof IHJWRBundleRow>(
    id: string,
    key: K,
    value: IHJWRBundleRow[K]
  ) => {
    setBundleDrafts((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, [key]: value };
        updated.totalQty = Number(
          (toNum(updated.noOfBundle) * toNum(updated.pcsPerBundle)).toFixed(2)
        );
        return updated;
      })
    );
  };

  const handleSaveBundles = () => {
    if (!editingDetailItemId) return;
    const sumBundles = Number(
      bundleDrafts.reduce((s, b) => s + toNum(b.noOfBundle), 0).toFixed(2)
    );
    const sumQty = Number(
      bundleDrafts.reduce((s, b) => s + toNum(b.totalQty), 0).toFixed(2)
    );
    const sumShort = Number(
      bundleDrafts.reduce((s, b) => s + toNum(b.shortQty), 0).toFixed(2)
    );
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== editingDetailItemId) return row;
        const orderQty = toNum(row.orderQty);
        const rate = toNum(row.rate);
        return {
          ...row,
          noOfItems: sumBundles,
          receivedQty: sumQty,
          shortQty: sumShort,
          pendingQty: Number(Math.max(0, orderQty - sumQty - sumShort).toFixed(2)),
          amount: Number((sumQty * rate).toFixed(2)),
          bundleDetails: bundleDrafts,
        };
      })
    );
    setEditingDetailItemId(null);
    toast.success("Bundle details saved. Click Update/Save to store in database.");
  };

  const totalCutQty = useMemo(
    () => Number(batches.reduce((s, b) => s + Number(b.cutQty || 0), 0).toFixed(2)),
    [batches]
  );

  const handleSave = async () => {
    if (!partyName.trim()) {
      toast.error("Select a party before saving.");
      setPartyDrawerOpen(true);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        returnNo,
        returnDate,
        entryMode,
        status: jobWorkStatus,
        orderId,
        orderNo,
        designSku,
        partyId: selectedPartyId || null,
        partyName,
        partyMobile,
        partyAddress,
        batches,
        items,
        remarks,
        preparedBy,
        checkedBy,
      };
      if (isEdit) {
        await inHouseJobWorkReturnService.update(editId, payload);
        toast.success("Job Work Return updated.");
      } else {
        await inHouseJobWorkReturnService.create(payload);
        toast.success("Job Work Return saved.");
      }
      router.push("/dashboard/production/in-house/job-work/return");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save record.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Return [ Job Work - In House ]">
      <div className="space-y-4 pb-10">
        {/* Header Card */}
        <div
          className={`${panel} px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <PackageX className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {isEdit ? "Edit " : ""}Return [ Job Work - In House ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage job work return records.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/in-house/job-work/return")
              }
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-[#F4D37C]/30 bg-[#FAF8F3] dark:bg-[#1A160D] text-xs font-semibold text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to List
            </button>

            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-bold text-slate-800 dark:text-[#F4D37C]">
              {returnNo || "IHJWR/2026-2027/0"}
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

        {/* Sub-header Bar: Mode pill + Party/SKU/Order chip */}
        <div
          className={`${panel} px-4 py-2.5 flex flex-wrap items-center justify-between gap-3`}
        >
          <button
            type="button"
            onClick={() => setEntryMode((m) => (m === "Manual" ? "Auto" : "Manual"))}
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs cursor-pointer hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-[10px] font-bold uppercase text-slate-500">ITEM</span>
            <span className="h-3.5 w-px bg-slate-300 dark:bg-white/[0.12]" />
            <span className="font-bold text-slate-900 dark:text-white">{entryMode}</span>
          </button>

          <button
            type="button"
            onClick={() => setPartyDrawerOpen(true)}
            className="inline-flex items-center gap-3 px-3.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#111827] border border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-center shrink-0">
              <Shirt className="w-4 h-4 text-[#B8860B] dark:text-[#F4D37C]" />
            </div>
            <div className="flex items-center gap-4 text-xs">
              <div>
                <div className="text-[10px] font-semibold text-slate-500">SKU</div>
                <div className="font-bold text-slate-900 dark:text-white max-w-[140px] truncate">
                  {designSku || "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500">Order No</div>
                <div className="font-bold text-slate-900 dark:text-white">
                  {orderNo || "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500">Party</div>
                <div className="font-bold underline decoration-[#F4D37C] text-slate-900 dark:text-white">
                  {partyName || "Select Party"}
                </div>
              </div>
            </div>
          </button>
        </div>

        {loading ? (
          <div className={`${panel} py-16 text-center text-xs text-slate-500`}>
            Loading form data...
          </div>
        ) : (
          <div className="relative overflow-x-clip space-y-4">
            {/* Batch Details Card */}
            <div className={`${panel} overflow-hidden`}>
              <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Batch Details.
                </h2>
                {isEdit && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                    {orderNo && (
                      <span className="inline-flex items-center h-7 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-slate-700 dark:text-slate-200">
                        {orderNo}
                      </span>
                    )}
                    <span className="inline-flex items-center h-7 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-slate-800 dark:text-[#F4D37C]">
                      Total Cutting Qty - {totalCutQty} Pcs.
                    </span>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#8C6D1F] dark:text-[#F4D37C] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-left w-11">No.</th>
                      {!isEdit && (
                        <th className="py-2.5 px-2 text-center w-10">
                          <input
                            type="checkbox"
                            checked={
                              batches.length > 0 && batches.every((b) => b.selected)
                            }
                            onChange={(e) =>
                              setBatches((prev) =>
                                prev.map((b) => ({ ...b, selected: e.target.checked }))
                              )
                            }
                            className="accent-[#E8C16D] cursor-pointer"
                          />
                        </th>
                      )}
                      <th className="py-2.5 px-3 text-left">Batch No.</th>
                      <th className="py-2.5 px-3 text-left">Date.</th>
                      <th className="py-2.5 px-3 text-right">No. of Taka.</th>
                      <th className="py-2.5 px-3 text-right">No. of Layer.</th>
                      <th className="py-2.5 px-3 text-right">Layer / Pcs.</th>
                      <th className="py-2.5 px-3 text-center">Layer Configuration.</th>
                      <th className="py-2.5 px-3 text-right">Cut Qty.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {batches.length === 0 ? (
                      <tr>
                        <td colSpan={isEdit ? 8 : 9} className="py-12 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                            <ClipboardList className="w-8 h-8 text-[#B8860B]/70 dark:text-[#F4D37C]/70" />
                            <span className="text-xs font-medium">No batch found</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      batches.map((b, idx) => (
                        <tr key={b.id}>
                          <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                          {!isEdit && (
                            <td className="py-2.5 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(b.selected)}
                                onChange={(e) =>
                                  setBatches((prev) =>
                                    prev.map((row) =>
                                      row.id === b.id
                                        ? { ...row, selected: e.target.checked }
                                        : row
                                    )
                                  )
                                }
                                className="accent-[#E8C16D] cursor-pointer"
                              />
                            </td>
                          )}
                          <td className="py-2.5 px-3 font-semibold">{b.batchNo}</td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                            {b.date || "-"}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {b.noOfTaka}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {b.noOfLayer}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {b.layerPerPcs}
                            </div>
                            <div className="text-[10px] text-slate-500">PCS</div>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isEdit ? (
                              <button
                                type="button"
                                onClick={() => setActiveBatchConfig(b)}
                                title={b.layerConfig || "Layer Configuration"}
                                className="w-7 h-7 rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 inline-flex items-center justify-center transition cursor-pointer"
                              >
                                <ListChecks className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              b.layerConfig || "-"
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            <div className="font-bold text-slate-900 dark:text-[#F4D37C]">
                              {Number(b.cutQty || 0).toLocaleString("en-IN")}
                            </div>
                            <div className="text-[10px] text-slate-500">PCS</div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Return details Card */}
            <div className={`${panel} overflow-hidden`}>
              <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Return details.
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#8C6D1F] dark:text-[#F4D37C] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-left w-11">No.</th>
                      <th className="py-2.5 px-3 text-left w-36">Size</th>
                      <th className="py-2.5 px-3 text-right w-24">Order Qty.</th>
                      <th className="py-2.5 px-3 text-right w-24">Pending Qty.</th>
                      <th className="py-2.5 px-3 text-left w-40">Detail.</th>
                      <th className="py-2.5 px-3 text-right w-24">No. of Items.</th>
                      <th className="py-2.5 px-3 text-right w-28">Received Qty.</th>
                      <th className="py-2.5 px-3 text-right w-24">Short Qty.</th>
                      <th className="py-2.5 px-3 text-right w-24">Rate.</th>
                      <th className="py-2.5 px-3 text-right w-28">Amount.</th>
                      <th className="py-2.5 px-2 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="py-12 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                            <ClipboardList className="w-8 h-8 text-[#B8860B]/70 dark:text-[#F4D37C]/70" />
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
                              value={row.size}
                              onChange={(e) =>
                                updateItemField(row.id, "size", e.target.value)
                              }
                              placeholder="Size / SKU"
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.orderQty || ""}
                              onChange={(e) =>
                                updateItemField(
                                  row.id,
                                  "orderQty",
                                  toNum(e.target.value)
                                )
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="py-2 px-3 text-right font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                            {row.pendingQty}
                          </td>
                          <td className="py-2 px-2 text-center">
                            {isEdit ? (
                              <button
                                type="button"
                                onClick={() => openBundleModal(row)}
                                title={row.detail || "Bundle Details"}
                                className="w-7 h-7 rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 inline-flex items-center justify-center transition cursor-pointer"
                              >
                                <ListChecks className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <input
                                type="text"
                                value={row.detail}
                                onChange={(e) =>
                                  updateItemField(row.id, "detail", e.target.value)
                                }
                                placeholder="Detail"
                                className={cellInput}
                              />
                            )}
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.noOfItems || ""}
                              onChange={(e) =>
                                updateItemField(
                                  row.id,
                                  "noOfItems",
                                  toNum(e.target.value)
                                )
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.receivedQty || ""}
                              onChange={(e) =>
                                updateItemField(
                                  row.id,
                                  "receivedQty",
                                  toNum(e.target.value)
                                )
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.shortQty || ""}
                              onChange={(e) =>
                                updateItemField(
                                  row.id,
                                  "shortQty",
                                  toNum(e.target.value)
                                )
                              }
                              className={`${cellInput} text-right text-rose-500`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.rate || ""}
                              onChange={(e) =>
                                updateItemField(row.id, "rate", toNum(e.target.value))
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="py-2 px-3 text-right font-bold tabular-nums text-slate-900 dark:text-[#F4D37C]">
                            ₹ {row.amount.toFixed(2)}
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
                  <tfoot>
                    <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-slate-900 dark:text-white">
                      <td colSpan={2} className="py-2.5 px-3 text-xs">
                        {isEdit ? `Total. ${items.length}` : ""}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        {totals.orderQty} {isEdit ? "Pcs" : ""}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        {totals.pendingQty} {isEdit ? "Pcs" : ""}
                      </td>
                      <td />
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {totals.noOfItems}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        {totals.receivedQty} {isEdit ? "Pcs" : ""}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-rose-500 whitespace-nowrap">
                        {totals.shortQty} {isEdit ? "Pcs" : ""}
                      </td>
                      <td />
                      <td className="py-2.5 px-3 text-right tabular-nums text-slate-900 dark:text-[#F4D37C] whitespace-nowrap">
                        ₹ {totals.amount.toFixed(2)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Footer Bar */}
            <div
              className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
            >
              <div className="flex flex-wrap items-center gap-3 flex-1">
                {isEdit && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span className="whitespace-nowrap">Job Work Status.</span>
                    <div className="w-28">
                      <ThemeSelectDropdown
                        value={jobWorkStatus}
                        onChange={setJobWorkStatus}
                        options={[
                          { value: "Open", label: "Open" },
                          { value: "Pending", label: "Pending" },
                          { value: "Completed", label: "Completed" },
                        ]}
                        usePortal
                        className="h-9 sm:h-9"
                        buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                      />
                    </div>
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Prepared By.
                  <input
                    type="text"
                    value={preparedBy}
                    onChange={(e) => setPreparedBy(e.target.value)}
                    placeholder="Prepared by"
                    className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>Checked By.</span>
                  <div className="w-48">
                    <ThemeSelectDropdown
                      value={checkedBy}
                      onChange={setCheckedBy}
                      options={userOptions}
                      placeholder="Select ..."
                      className="h-9 sm:h-9"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Remarks.
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Write remarks"
                    className="h-9 w-56 sm:w-72 md:w-80 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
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
              <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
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

              <div className="px-3 sm:px-6 pb-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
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
                      <div className="col-span-2 rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                        <span className="text-[10px] text-slate-400">Address</span>
                        <p className="line-clamp-2 font-semibold mt-0.5">
                          {partyAddress || "—"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {partyName && (
                  <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                    <div className="px-3 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-end gap-2 bg-[#FAF8F4] dark:bg-[#121620]">
                      <div className="relative flex-1 max-w-[240px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={orderSearch}
                          onChange={(e) => setOrderSearch(e.target.value)}
                          placeholder="Global search..."
                          className="h-8 w-full pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs outline-none focus:border-[#E8C16D]"
                        />
                      </div>
                    </div>

                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] uppercase text-[#8C6D1F] dark:text-[#F4D37C]">
                          <th className="py-2.5 px-3 text-left w-10">No.</th>
                          <th className="py-2.5 px-3 text-center w-14">Select</th>
                          <th className="py-2.5 px-3 text-left">Design SKU.</th>
                          <th className="py-2.5 px-3 text-left">Order No.</th>
                          <th className="py-2.5 px-3 text-right">Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                        {partyOrders.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center">
                              <div className="flex flex-col items-center gap-1.5 text-slate-500">
                                <ClipboardList className="w-6 h-6 text-[#B8860B]/70 dark:text-[#F4D37C]/70" />
                                <span className="text-xs">No pending data</span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          partyOrders.map((ord, idx) => {
                            const active = ord.id === orderId;
                            const skus = (ord.items || [])
                              .map((it) => it.designSku)
                              .filter(Boolean)
                              .join(", ");
                            return (
                              <tr
                                key={ord.id}
                                className={active ? "bg-[#F4D37C]/10" : ""}
                              >
                                <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleSelectOrder(ord)}
                                    className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition cursor-pointer ${
                                      active
                                        ? "bg-[#F4D37C] text-[#111827]"
                                        : "bg-slate-200 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-[#F4D37C]/40"
                                    }`}
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                  </button>
                                </td>
                                <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200 max-w-[140px] truncate">
                                  {skus || "-"}
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                                  {ord.orderNo}
                                </td>
                                <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                                  {ord.orderQty}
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

      {/* Layer Configuration Modal */}
      {activeBatchConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-md rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#11151E] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Layer Configuration
                </h3>
                <p className="text-xs text-slate-500">Batch #{activeBatchConfig.batchNo}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveBatchConfig(null)}
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#0B0F18] p-3">
                <div className="text-[10px] text-slate-500">Date</div>
                <div className="font-bold mt-0.5">{activeBatchConfig.date || "-"}</div>
              </div>
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#0B0F18] p-3">
                <div className="text-[10px] text-slate-500">No. of Taka</div>
                <div className="font-bold mt-0.5">{activeBatchConfig.noOfTaka}</div>
              </div>
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#0B0F18] p-3">
                <div className="text-[10px] text-slate-500">No. of Layer</div>
                <div className="font-bold mt-0.5">{activeBatchConfig.noOfLayer}</div>
              </div>
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#0B0F18] p-3">
                <div className="text-[10px] text-slate-500">Layer / Pcs</div>
                <div className="font-bold mt-0.5">{activeBatchConfig.layerPerPcs} PCS</div>
              </div>
              <div className="col-span-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#0B0F18] p-3">
                <div className="text-[10px] text-slate-500">Configuration / Material</div>
                <div className="font-bold mt-0.5">{activeBatchConfig.layerConfig || "-"}</div>
              </div>
              <div className="col-span-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#0B0F18] p-3 flex items-center justify-between">
                <span className="text-[10px] text-slate-500 uppercase font-semibold">Cut Qty</span>
                <span className="font-bold text-[#8C6D1F] dark:text-[#F4D37C]">
                  {Number(activeBatchConfig.cutQty || 0).toLocaleString("en-IN")} PCS
                </span>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveBatchConfig(null)}
                className="h-9 px-4 rounded-xl bg-[#F4D37C] text-[#111827] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bundle Details Modal */}
      {(() => {
        const detailItem = items.find((it) => it.id === editingDetailItemId);
        if (!detailItem) return null;
        const sumBundles = bundleDrafts.reduce((s, b) => s + toNum(b.noOfBundle), 0);
        const sumTotalQty = bundleDrafts.reduce((s, b) => s + toNum(b.totalQty), 0);
        const sumShortQty = bundleDrafts.reduce((s, b) => s + toNum(b.shortQty), 0);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4">
            <div className="w-full max-w-3xl rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#11151E] shadow-2xl p-5 space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Bundle Details
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Pending Qty:{" "}
                    <span className="font-bold text-[#B8860B] dark:text-[#F4D37C]">
                      {detailItem.pendingQty} Pcs.
                    </span>{" "}
                    Press Enter in Qty field to add new row.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingDetailItemId(null)}
                  className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Table */}
              <div className="overflow-x-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#0B0F18]">
                <table className="w-full min-w-[620px] text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-[11px] font-bold text-[#8C6D1F] dark:text-slate-200 whitespace-nowrap divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                      <th className="py-2.5 px-3 text-left w-12">No.</th>
                      <th className="py-2.5 px-3 text-right">No. of Bundle</th>
                      <th className="py-2.5 px-3 text-right">Pcs / Bundle</th>
                      <th className="py-2.5 px-3 text-right">Total Qty.</th>
                      <th className="py-2.5 px-3 text-right">Short Qty.</th>
                      <th className="py-2.5 px-2 w-12" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {bundleDrafts.map((row, idx) => (
                      <tr key={row.id}>
                        <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            value={row.noOfBundle || ""}
                            onChange={(e) =>
                              handleUpdateBundle(
                                row.id,
                                "noOfBundle",
                                toNum(e.target.value)
                              )
                            }
                            className={`${cellInput} text-right`}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            value={row.pcsPerBundle || ""}
                            onChange={(e) =>
                              handleUpdateBundle(
                                row.id,
                                "pcsPerBundle",
                                toNum(e.target.value)
                              )
                            }
                            className={`${cellInput} text-right`}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <div className="h-8 rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#111827] px-2.5 flex items-center justify-end font-semibold text-slate-900 dark:text-white tabular-nums">
                            {row.totalQty.toFixed(2)}
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            value={row.shortQty || ""}
                            onChange={(e) =>
                              handleUpdateBundle(
                                row.id,
                                "shortQty",
                                toNum(e.target.value)
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                setBundleDrafts((prev) => [...prev, makeEmptyBundle()]);
                              }
                            }}
                            className={`${cellInput} text-right text-rose-500`}
                          />
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setBundleDrafts((prev) =>
                                prev.length > 1
                                  ? prev.filter((r) => r.id !== row.id)
                                  : [makeEmptyBundle()]
                              )
                            }
                            className="w-7 h-7 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-slate-900 dark:text-white divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        Total. {bundleDrafts.length}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {sumBundles}
                      </td>
                      <td />
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {sumTotalQty}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-rose-500">
                        {sumShortQty}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setBundleDrafts((prev) => [...prev, makeEmptyBundle()])}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Row
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDetailItemId(null)}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.1] transition cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveBundles}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold shadow-sm transition cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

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
