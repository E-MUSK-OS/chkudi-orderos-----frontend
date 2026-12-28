"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronDown,
  ChevronsUpDown,
  ClipboardList,
  Plus,
  PlusCircle,
  RefreshCw,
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
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import CircleSelectButton from "@/components/ui/CircleSelectButton";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import {
  CuttingLotOption,
  CuttingMaterialOption,
  CuttingOrderItem,
  CuttingPartyOption,
  CuttingSizeRow,
  cuttingOrderService,
} from "./services/cuttingOrder.service";
import {
  MaterialIssueOrderRecord,
  materialIssueOrderService,
} from "./services/materialIssueOrder.service";

function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const WORKSITE_OPTIONS: ThemeSelectOption[] = [
  { value: "In House", label: "In House" },
  { value: "Out Side", label: "Out Side" },
];

export default function CreateCuttingOrderView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get("id");
  const isEditing = Boolean(orderId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [existingPartyName, setExistingPartyName] = useState("");
  const [selectedSendUser, setSelectedSendUser] = useState("");
  const [editingMaterialIdx, setEditingMaterialIdx] = useState<number | null>(null);
  const [editingAlterationIdx, setEditingAlterationIdx] = useState<number | null>(null);
  const [minOrders, setMinOrders] = useState<MaterialIssueOrderRecord[]>([]);
  const [minDropdownOpen, setMinDropdownOpen] = useState(false);
  const minDropdownRef = useRef<HTMLDivElement>(null);

  const [orderNo, setOrderNo] = useState("CPO/2026-2027/1");
  const [orderDate, setOrderDate] = useState(todayIso);
  const [expReqDate, setExpReqDate] = useState(todayIso);
  const [worksiteType, setWorksiteType] = useState("In House");
  const [lotNo, setLotNo] = useState("");
  const [productSku, setProductSku] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("OrderOS User");

  // Slide-over Party Details Drawer (Select Master + Worksite Type + Lot Selection)
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [partyDropdownOpen, setPartyDropdownOpen] = useState(false);
  const [partySearch, setPartySearch] = useState("");
  const [partyId, setPartyId] = useState("");
  const [drawerLotSearch, setDrawerLotSearch] = useState("");
  const [selectedDrawerLots, setSelectedDrawerLots] = useState<string[]>([]);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const partyDropdownRef = useRef<HTMLDivElement>(null);

  const [materials, setMaterials] = useState<CuttingMaterialOption[]>([]);
  const [parties, setParties] = useState<CuttingPartyOption[]>([]);
  const [lots, setLots] = useState<CuttingLotOption[]>([]);
  const [sizes, setSizes] = useState<CuttingSizeRow[]>([]);
  const [items, setItems] = useState<CuttingOrderItem[]>([]);

  const loadMeta = useCallback(async () => {
    try {
      setLoading(true);
      const [data, mioData] = await Promise.all([
        cuttingOrderService.getAll(),
        materialIssueOrderService.getAll().catch(() => ({ orders: [] })),
      ]);
      setMaterials(data.materials || []);
      setParties(data.parties || []);
      setLots(data.lots || []);
      setMinOrders(mioData.orders || []);

      if (orderId) {
        const existing = (data.orders || []).find((o) => o.id === orderId);
        if (existing) {
          setOrderNo(existing.orderNo);
          setOrderDate(
            existing.orderDate
              ? new Date(existing.orderDate).toISOString().split("T")[0]
              : todayIso()
          );
          setExpReqDate(
            existing.expReqDate
              ? new Date(existing.expReqDate).toISOString().split("T")[0]
              : todayIso()
          );
          setWorksiteType(existing.worksiteType || "In House");
          setLotNo(existing.lotNo || "");
          setProductSku(existing.productSku || "");
          setReferenceNo(existing.referenceNo || "");
          setPartyId(existing.partyId || "");
          setExistingPartyName(existing.partyName || "");
          setSizes(Array.isArray(existing.sizes) ? existing.sizes : []);
          setItems(Array.isArray(existing.items) ? existing.items : []);
          setRemarks(existing.remarks || "");
          setPreparedBy(existing.preparedBy || data.preparedBy || "OrderOS User");
        } else {
          toast.error("Cutting order not found.");
        }
      } else {
        setOrderNo(data.nextOrderNo || "CPO/2026-2027/1");
        setPreparedBy(data.preparedBy || "OrderOS User");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load form options");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadMeta();
    if (!orderId) {
      const timer = setTimeout(() => setPartyDrawerOpen(true), 150);
      return () => clearTimeout(timer);
    }
  }, [loadMeta, orderId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        partyDropdownRef.current &&
        !partyDropdownRef.current.contains(e.target as Node)
      ) {
        setPartyDropdownOpen(false);
      }
      if (
        minDropdownRef.current &&
        !minDropdownRef.current.contains(e.target as Node)
      ) {
        setMinDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const lotOptions: ThemeSelectOption[] = useMemo(
    () =>
      lots.map((l) => ({
        value: l.lotNo,
        label: l.productSku ? `${l.lotNo} (${l.productSku})` : l.lotNo,
      })),
    [lots]
  );

  const materialOptions: ThemeSelectOption[] = useMemo(
    () =>
      materials.map((m) => ({
        value: m.id,
        label: m.materialName,
      })),
    [materials]
  );

  const filteredParties = useMemo(() => {
    const q = partySearch.trim().toLowerCase();
    if (!q) return parties;
    return parties.filter(
      (p) =>
        p.partyName.toLowerCase().includes(q) ||
        (p.mobile || "").toLowerCase().includes(q) ||
        (p.address || "").toLowerCase().includes(q)
    );
  }, [parties, partySearch]);

  const selectedParty = useMemo(
    () => parties.find((p) => p.id === partyId) || null,
    [parties, partyId]
  );

  const selectedLotsList = useMemo(() => {
    const lotNos = lotNo
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return lotNos
      .map((no) => lots.find((l) => l.lotNo === no))
      .filter((l): l is CuttingLotOption => Boolean(l));
  }, [lots, lotNo]);

  const selectedLot = selectedLotsList[0] || null;

  const handleSelectLots = (chosenLotNos: string[]) => {
    const uniqueNos = Array.from(
      new Set(chosenLotNos.map((s) => s.trim()).filter(Boolean))
    );
    const matchedLots = uniqueNos
      .map((no) => lots.find((l) => l.lotNo === no))
      .filter((l): l is CuttingLotOption => Boolean(l));

    if (matchedLots.length === 0) {
      setLotNo("");
      setProductSku("");
      setSizes([]);
      return;
    }

    setLotNo(matchedLots.map((l) => l.lotNo).join(","));
    setProductSku(
      Array.from(
        new Set(matchedLots.map((l) => l.productSku).filter(Boolean))
      ).join(", ")
    );

    const sizeMap = new Map<string, CuttingSizeRow>();
    for (const lot of matchedLots) {
      if (!Array.isArray(lot.sizes)) continue;
      for (const s of lot.sizes) {
        const sizeKey = String(s.size || "").trim();
        if (!sizeKey || sizeMap.has(sizeKey)) continue;
        const qty = Number(s.qty || 0);
        sizeMap.set(sizeKey, {
          size: sizeKey,
          target: qty,
          pending: qty,
          order: qty,
        });
      }
    }
    setSizes(Array.from(sizeMap.values()));
  };

  const handleSelectLot = (chosenLotNo: string) => {
    setSelectedDrawerLots(chosenLotNo ? [chosenLotNo] : []);
    handleSelectLots(chosenLotNo ? [chosenLotNo] : []);
  };

  const updateSizeOrderQty = (idx: number, val: number) => {
    setSizes((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, order: Math.max(0, val) } : row))
    );
  };

  const totalSizeOrderQty = useMemo(
    () => sizes.reduce((s, r) => s + (Number(r.order) || 0), 0),
    [sizes]
  );

  const addMaterialRow = () => {
    setItems((prev) => [
      ...prev,
      {
        materialId: "",
        materialName: "",
        rate: 0,
        quantity: totalSizeOrderQty,
        avgConsumption: 1,
        requiredQty: totalSizeOrderQty,
        realStock: 0,
        availableStock: 0,
        partyAvailableStock: 0,
        issueQty: 0,
        width: 0,
        gsm: 0,
        alteration: 0,
        unit: "Pcs",
        amount: 0,
      },
    ]);
    setEditingMaterialIdx(items.length);
  };

  const handleSelectMaterial = (idx: number, matId: string) => {
    const mat = materials.find((m) => m.id === matId);
    if (!mat) return;
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const rate = mat.rate || 0;
        const avg = Number(row.avgConsumption ?? 1);
        const orderQty = Number(row.quantity || totalSizeOrderQty || 0);
        const alt = Number(row.alteration || 0);
        const reqQty = Number((orderQty * avg + alt).toFixed(2));
        return {
          ...row,
          materialId: mat.id,
          materialName: mat.materialName,
          rate,
          quantity: orderQty,
          avgConsumption: avg,
          requiredQty: reqQty,
          realStock: mat.realStock,
          availableStock: mat.availableStock,
          width: mat.width ?? row.width ?? 0,
          gsm: mat.gsm ?? row.gsm ?? 0,
          unit: mat.unit || "Pcs",
          amount: Number((rate * reqQty).toFixed(2)),
        };
      })
    );
    setEditingMaterialIdx(null);
  };

  const updateMaterialRow = (idx: number, patch: Partial<CuttingOrderItem>) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        const orderQty = Number(next.quantity) || 0;
        const avg = Number(next.avgConsumption ?? 1);
        const alt = Number(next.alteration) || 0;
        next.requiredQty = Number((orderQty * avg + alt).toFixed(2));
        next.amount = Number(((Number(next.rate) || 0) * next.requiredQty).toFixed(2));
        return next;
      })
    );
  };

  const removeMaterialRow = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const effectiveOrderQty = useMemo(() => {
    if (totalSizeOrderQty > 0) return totalSizeOrderQty;
    return items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
  }, [totalSizeOrderQty, items]);

  const handleSave = async () => {
    const validSizes = sizes.filter((s) => s.size.trim() !== "");
    const validItems = items.filter((it) => it.materialName.trim() !== "");

    if (validSizes.length === 0 && validItems.length === 0) {
      toast.error("Please select a Lot or add at least one Required Material.");
      return;
    }
    if (effectiveOrderQty <= 0) {
      toast.error("Order quantity must be greater than 0.");
      return;
    }

    try {
      setSaving(true);
      const payload = {
        orderNo,
        orderDate: orderDate
          ? new Date(`${orderDate}T00:00:00`).toISOString()
          : new Date().toISOString(),
        expReqDate: expReqDate
          ? new Date(`${expReqDate}T00:00:00`).toISOString()
          : null,
        worksiteType,
        lotNo,
        productSku,
        referenceNo,
        partyId: selectedParty?.id || null,
        partyName: selectedParty?.partyName || null,
        partyMobile: selectedParty?.mobile || null,
        partyAddress: selectedParty?.address || null,
        partyGstin: selectedParty?.gstin || null,
        sizes: validSizes,
        items: validItems,
        remarks,
        preparedBy,
      };
      if (isEditing && orderId) {
        await cuttingOrderService.update(orderId, payload);
        toast.success(`Cutting Order ${orderNo} updated.`);
      } else {
        await cuttingOrderService.create(payload);
        toast.success(`Cutting Order ${orderNo} created.`);
      }
      router.push("/dashboard/production/in-house/cutting/order");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Cutting Order");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!isEditing || !orderId) return;
    try {
      setDeleting(true);
      await cuttingOrderService.remove(orderId);
      toast.success(`Cutting Order ${orderNo} deleted.`);
      setConfirmDeleteOpen(false);
      router.push("/dashboard/production/in-house/cutting/order");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete cutting order");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout title="Create Cutting Order">
      <div className="space-y-4 font-sans min-w-0 w-full">
        {/* 1. Top Header Bar */}
        <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
                <ClipboardList className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Order [ Cutting ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  In House • Cutting Order
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto sm:ml-auto">
              <button
                type="button"
                onClick={() =>
                  router.push("/dashboard/production/in-house/cutting/order")
                }
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/20 active:scale-[0.98] cursor-pointer min-h-[40px] w-full sm:w-auto"
              >
                <ArrowLeft className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Back to List</span>
              </button>

              <div className="h-10 sm:h-11 px-2 sm:px-3.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-[11px] sm:text-sm flex items-center justify-center whitespace-nowrap select-all w-full sm:w-auto">
                {orderNo}
              </div>

              <div className="w-full sm:w-36">
                <DatePicker
                  allowInput
                  value={orderDate}
                  onChange={(_, str) => setOrderDate(str || todayIso())}
                  placeholder="YYYY-MM-DD"
                  dateFormat="yyyy-MM-dd"
                  className="w-full"
                  buttonClassName="h-10 sm:h-11 px-2.5 rounded-2xl text-xs sm:text-sm font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-3 sm:px-6 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-md hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer min-h-[40px] w-full sm:w-auto shrink-0 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>
                  {saving ? "Saving..." : isEditing ? "Update Order" : "Save Order"}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* 2. Worksite & Party Header Bar */}
        <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!isEditing && (
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 xl:gap-4 min-w-0 w-full sm:w-auto">
                <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap w-24 sm:w-auto shrink-0">
                    Lots
                  </label>
                  <ThemeSelectDropdown
                    value={lotNo}
                    onChange={handleSelectLot}
                    options={lotOptions}
                    placeholder={lots.length === 0 ? "No lots" : "Select Lot"}
                    searchable
                    searchPlaceholder="Search lot..."
                    usePortal
                    className="flex-1 sm:flex-none sm:w-48 lg:w-36 xl:w-48 min-w-0"
                    buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs font-semibold rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                  />
                </div>

                <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap w-24 sm:w-auto shrink-0">
                    Reference No.
                  </label>
                  <input
                    type="text"
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    placeholder="Reference No."
                    className="h-10 sm:h-11 flex-1 sm:flex-none sm:w-40 lg:w-32 xl:w-40 min-w-0 px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>
              </div>
            )}

            {/* Compact Lot + Worksite + Select Party Chip (opens Party Details drawer) */}
            <button
              type="button"
              onClick={() => setPartyDrawerOpen(true)}
              className="w-full sm:w-auto sm:ml-auto inline-flex flex-wrap items-center gap-3 px-3 py-2 sm:py-1.5 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition-all cursor-pointer shadow-xs"
            >
              <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] shrink-0">
                <Shirt className="w-4 h-4" />
              </div>
              {selectedLot && (
                <>
                  <div className="text-left leading-tight">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">
                      LOT NO.
                    </div>
                    <div className="text-[11px] font-bold font-mono text-[#0A0E1A] dark:text-white">
                      {lotNo}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-[#E8C16D]/30" />
                  <div className="text-left leading-tight">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      SKU
                    </div>
                    <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white truncate max-w-[160px]">
                      {productSku || selectedLot.productSku || "-"}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-[#E8C16D]/30" />
                  <div className="text-left leading-tight">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Category
                    </div>
                    <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white truncate max-w-[110px]">
                      {selectedLot.category || "-"}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-[#E8C16D]/30" />
                  <div className="text-left leading-tight">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Ref. Party
                    </div>
                    <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white truncate max-w-[140px]">
                      {selectedLot.partyName || "-"}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-[#E8C16D]/30" />
                </>
              )}
              <div className="text-left leading-tight">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Worksite
                </div>
                <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white">
                  {selectedParty || existingPartyName ? worksiteType : "—"}
                </div>
              </div>
              <div className="h-6 w-px bg-[#E8C16D]/30" />
              <div className="text-left leading-tight">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Party
                </div>
                <div className="text-[11px] font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-2 truncate max-w-[140px]">
                  {selectedParty?.partyName || existingPartyName || "Select Party"}
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* 3. Main Content Area (Scoped for Slide-over Party Details Drawer) */}
        <div
          className={`relative min-w-0 w-full overflow-x-clip ${
            partyDrawerOpen ? "min-h-[calc(100vh-235px)] sm:min-h-[580px]" : ""
          }`}
        >
          <div className="space-y-4">
          {/* Row 1: Order Details (Size Table) + Order [ Lot Wise ] */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left: Order Details. (Size breakdown) */}
            <section className="lg:col-span-4 min-w-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm flex flex-col justify-between space-y-3">
              <div className="space-y-3">
                <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                  Order Details.
                </h2>

                <div className="w-full overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                  <table className="w-full text-left border-collapse text-xs font-sans">
                    <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-10">No.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">Size.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">Target.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">Pending.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-20">Order.</th>
 </tr>
 </thead>
                    <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                      {sizes.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center">
                            <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                              <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                                <ClipboardList className="w-5 h-5" />
                              </div>
                              <p className="text-xs font-medium">
                                No data available
                              </p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        sizes.map((row, idx) => (
                          <tr key={row.size + idx}>
                            <td className="py-2 px-2.5 text-left font-mono text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-2.5 font-mono font-bold text-[#0A0E1A] dark:text-white text-left">
                              {row.size}
                            </td>
                            <td className="py-2 px-2.5 text-left font-mono text-slate-500">
                              <div>{row.target}</div>
                              <div className="text-[9px] font-sans text-slate-400 leading-none mt-0.5">
                                PCS
                              </div>
                            </td>
                            <td className="py-2 px-2.5 text-left font-mono text-slate-500">
                              <div>{row.pending}</div>
                              <div className="text-[9px] font-sans text-slate-400 leading-none mt-0.5">
                                PCS
                              </div>
                            </td>
                            <td className="py-1.5 px-2 text-left">
                              <input
                                type="number"
                                min={0}
                                value={row.order}
                                onChange={(e) =>
                                  updateSizeOrderQty(
                                    idx,
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                                className="w-16 h-7 px-2 text-xs text-right font-mono font-bold rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] flex justify-end text-xs font-bold font-mono text-[#0A0E1A] dark:text-white">
                Total. {totalSizeOrderQty} Pcs
              </div>
            </section>

            {/* Right: Order [ Lot Wise ]. */}
            <section className="lg:col-span-8 min-w-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm flex flex-col space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                  Order [ Lot Wise ].
                </h2>
                {lotNo && (
                  <button
                    type="button"
                    onClick={() => setPartyDrawerOpen(true)}
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono text-[11px] font-bold hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition-colors cursor-pointer"
                  >
                    {lotNo}
                    {productSku ? ` • ${productSku}` : ""}
                  </button>
                )}
              </div>

              {loading ? (
                <div className="flex-1 min-h-[180px] flex items-center justify-center text-xs text-slate-400">
                  Loading cutting lots...
                </div>
              ) : selectedLotsList.length > 0 ? (
                <div
                  className={`grid gap-3 flex-1 ${
                    selectedLotsList.length > 1
                      ? "grid-cols-1 md:grid-cols-2"
                      : "grid-cols-1"
                  }`}
                >
                  {selectedLotsList.map((lotItem) => {
                    const lotRows = (Array.isArray(lotItem.sizes) ? lotItem.sizes : []).map(
                      (s) => {
                        const sizeName = String(s.size || "");
                        const matchedSize = sizes.find((r) => r.size === sizeName);
                        const qty = Number(s.qty || 0);
                        return {
                          size: sizeName,
                          target: qty,
                          pending: qty,
                          order: matchedSize ? Number(matchedSize.order) || 0 : qty,
                        };
                      }
                    );
                    const lotOrderTotal = lotRows.reduce(
                      (sum, r) => sum + (Number(r.order) || 0),
                      0
                    );
                    return (
                      <div
                        key={lotItem.lotNo}
                        className="rounded-xl border border-[#E7E0D2]/80 dark:border-white/[0.06] overflow-hidden flex flex-col"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#FFFBF2] dark:bg-[#080B11] border-b border-[#E7E0D2]/70 dark:border-white/[0.06] text-xs font-bold text-[#0A0E1A] dark:text-white">
                          <span>Lot No. {lotItem.lotNo}</span>
                          <span className="text-slate-600 dark:text-slate-300 truncate">
                            SKU. {lotItem.productSku || "-"}
                          </span>
                          <span className="font-mono">
                            Total. {lotOrderTotal} Pcs.
                          </span>
                        </div>
                        <div className="overflow-x-auto flex-1">
                          <table className="w-full text-xs text-left font-sans">
                            <thead>
                              <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.06] text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                                <th className="py-2.5 sm:py-3 px-3 text-left">Size</th>
                                <th className="py-2.5 sm:py-3 px-3 text-left">Target</th>
                                <th className="py-2.5 sm:py-3 px-3 text-left">Past</th>
                                <th className="py-2.5 sm:py-3 px-3 text-left">Pending</th>
                                <th className="py-2.5 sm:py-3 px-3 text-left">Order</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E7E0D2]/50 dark:divide-white/[0.05] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                              {lotRows.map((row) => (
                                <tr
                                  key={row.size}
                                  className="hover:bg-[#FAF8F4]/50 dark:hover:bg-white/[0.02]"
                                >
                                  <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white text-left">
                                    {row.size}
                                  </td>
                                  <td className="py-2 px-3 text-left font-mono text-slate-500 dark:text-slate-300">
                                    {row.target}
                                  </td>
                                  <td className="py-2 px-3 text-left font-mono text-slate-500 dark:text-slate-400">
                                    0
                                  </td>
                                  <td className="py-2 px-3 text-left font-mono text-slate-500 dark:text-slate-300">
                                    {row.pending}
                                  </td>
                                  <td className="py-2 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                                    {row.order}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="border-t border-[#E7E0D2]/70 dark:border-white/[0.06] bg-[#FAF8F4]/60 dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
                                <td colSpan={4} className="py-3 sm:py-3.5 px-3 text-left">
                                  Total:
                                </td>
                                <td className="py-3 sm:py-3.5 px-3 text-left font-mono">
                                  {lotOrderTotal}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : lotNo && sizes.length > 0 ? (
                <div className="rounded-xl border border-[#E7E0D2]/80 dark:border-white/[0.06] overflow-hidden flex flex-col flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#FFFBF2] dark:bg-[#080B11] border-b border-[#E7E0D2]/70 dark:border-white/[0.06] text-xs font-bold text-[#0A0E1A] dark:text-white">
                    <span>Lot No. {lotNo}</span>
                    <span className="text-slate-600 dark:text-slate-300 truncate">
                      SKU. {productSku || "-"}
                    </span>
                    <span className="font-mono">
                      Total. {totalSizeOrderQty} Pcs.
                    </span>
                  </div>
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full text-xs text-left font-sans">
                      <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.06] text-[#8E6518] dark:text-[#E8C16D] text-sm font-bold font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
 <th className="py-2.5 sm:py-3 px-3 text-left">Size</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Target</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Past</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Pending</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Order</th>
 </tr>
 </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/50 dark:divide-white/[0.05] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                        {sizes.map((row) => (
                          <tr
                            key={row.size}
                            className="hover:bg-[#FAF8F4]/50 dark:hover:bg-white/[0.02]"
                          >
                            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white text-left">
                              {row.size}
                            </td>
                            <td className="py-2 px-3 text-left font-mono text-slate-500 dark:text-slate-300">
                              {row.target}
                            </td>
                            <td className="py-2 px-3 text-left font-mono text-slate-500 dark:text-slate-400">
                              0
                            </td>
                            <td className="py-2 px-3 text-left font-mono text-slate-500 dark:text-slate-300">
                              {row.pending}
                            </td>
                            <td className="py-2 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                              {row.order}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-[#E7E0D2]/70 dark:border-white/[0.06] bg-[#FAF8F4]/60 dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
                          <td colSpan={4} className="py-3 sm:py-3.5 px-3 text-left">
                            Total:
                          </td>
                          <td className="py-3 sm:py-3.5 px-3 text-left font-mono">
                            {totalSizeOrderQty}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-[180px] flex items-center justify-center text-xs text-slate-400">
                  No cutting lot data available
                </div>
              )}
            </section>
          </div>

          {/* Row 2: Required Material. */}
          <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                  Required Material.
                </h2>
                {isEditing && (
                  <span className="inline-flex items-center h-7 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    CAD Programs (0)
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 ml-auto">
                {isEditing && (
                  <>
                    <div className="inline-flex items-center gap-1.5">
                      <ThemeSelectDropdown
                        value={selectedSendUser}
                        onChange={setSelectedSendUser}
                        options={parties.map((p) => ({
                          value: p.id,
                          label: p.partyName,
                        }))}
                        placeholder="Select user"
                        searchable
                        usePortal
                        className="w-36"
                        buttonClassName="w-full justify-between h-8 px-2.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-slate-700 dark:text-slate-300"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          toast.info(
                            selectedSendUser
                              ? "Notification queued for selected user."
                              : "Please select a user first."
                          )
                        }
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#080B11] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-[#E8C16D] cursor-pointer"
                      >
                        <span>Send</span>
                        <Bell className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="relative" ref={minDropdownRef}>
                      <button
                        type="button"
                        onClick={() => setMinDropdownOpen((o) => !o)}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#171C28] text-xs font-semibold text-slate-700 dark:text-white hover:border-[#E8C16D] cursor-pointer"
                      >
                        <span>MIN Orders</span>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      </button>

                      {minDropdownOpen && (
                        <div className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl z-30 overflow-hidden">
                          <div className="px-3.5 py-2.5 text-xs font-medium text-slate-400 border-b border-[#E7E0D2]/60 dark:border-white/[0.08]">
                            Select MIN Order
                          </div>
                          <div className="max-h-48 overflow-y-auto divide-y divide-[#E7E0D2]/40 dark:divide-white/[0.05]">
                            {(lotNo && minOrders.some((m) => m.lotNo === lotNo)
                              ? minOrders.filter((m) => m.lotNo === lotNo)
                              : minOrders
                            ).map((mio) => (
                              <button
                                key={mio.id}
                                type="button"
                                onClick={() => {
                                  setMinDropdownOpen(false);
                                  router.push(
                                    `/dashboard/production/material-issue-order/create?id=${mio.id}`
                                  );
                                }}
                                className="w-full text-left px-3.5 py-2.5 text-xs font-mono font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                              >
                                {mio.miOrderNo}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setMinDropdownOpen(false);
                              const qs = lotNo
                                ? `?lotNo=${encodeURIComponent(lotNo)}`
                                : "";
                              router.push(
                                `/dashboard/production/material-issue-order/create${qs}`
                              );
                            }}
                            className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white border-t border-[#E7E0D2]/60 dark:border-white/[0.08] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                          >
                            <PlusCircle className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                            <span>Create New MIN Order</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
              <table className="w-full text-left border-collapse min-w-[960px] font-sans">
                <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
 <th className="py-2.5 sm:py-3 px-3 text-left w-12">No.</th>
 <th className="py-2.5 sm:py-3 px-3 min-w-[220px] text-left">Material SKU.</th>
 <th className="py-2.5 sm:py-3 px-3 w-28 text-left">Order Qty.</th>
 <th className="py-2.5 sm:py-3 px-3 w-32 text-left">Avg Consumption.</th>
 <th className="py-2.5 sm:py-3 px-3 w-28 text-left">Required Qty.</th>
 <th className="py-2.5 sm:py-3 px-3 w-24 text-left">Real Stock.</th>
 <th className="py-2.5 sm:py-3 px-3 w-28 text-left">Available Stock.</th>
 <th className="py-2.5 sm:py-3 px-3 w-36 text-left">Party Available Stock.</th>
 {isEditing && (
 <th className="py-2.5 sm:py-3 px-3 w-24 text-left">Issue Qty.</th>
 )}
 <th className="py-2.5 sm:py-3 px-3 w-24 text-left">Alteration.</th>
 <th className="py-2.5 sm:py-3 px-2 w-10 text-left" />
 </tr>
 </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={isEditing ? 11 : 10} className="py-10 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                            <ClipboardList className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-medium">
                            Order Record Not Found
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    items.map((row, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-2.5 px-3 text-left font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 text-left">
                          {row.materialName && editingMaterialIdx !== idx ? (
                            <button
                              type="button"
                              onClick={() => setEditingMaterialIdx(idx)}
                              className="text-left group cursor-pointer"
                              title="Click to change material"
                            >
                              <div className="font-bold text-[#0A0E1A] dark:text-white group-hover:text-[#B88728] dark:group-hover:text-[#E8C16D]">
                                {row.materialName}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                Width: {row.width ?? 0} &nbsp; GSM: {row.gsm ?? 0}
                              </div>
                            </button>
                          ) : (
                            <div className="w-full max-w-[260px] min-w-[200px]">
                              <ThemeSelectDropdown
                                value={row.materialId || ""}
                                onChange={(v) => handleSelectMaterial(idx, v)}
                                options={materialOptions}
                                placeholder={row.materialName || "Select Material..."}
                                searchable
                                searchPlaceholder="Search material..."
                                usePortal
                                className="w-full"
                                buttonClassName="w-full justify-between h-8 px-2.5 text-xs rounded-xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                              />
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {Number(row.quantity || 0)}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                          <div>{Number(row.avgConsumption ?? 1)}</div>
                          <div className="text-[9px] font-sans font-normal text-slate-400 uppercase mt-0.5">
                            {row.unit || "KG"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                          <div>{Number(row.requiredQty || 0).toFixed(2)}</div>
                          <div className="text-[9px] font-sans font-normal text-slate-400 uppercase mt-0.5">
                            {row.unit || "KG"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono text-slate-500 dark:text-slate-300">
                          <div>{Number(row.realStock || 0).toFixed(2)}</div>
                          <div className="text-[9px] font-sans text-slate-400 uppercase mt-0.5">
                            {row.unit || "KG"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono text-slate-500 dark:text-slate-300">
                          <div>{Number(row.availableStock || 0).toFixed(2)}</div>
                          <div className="text-[9px] font-sans text-slate-400 uppercase mt-0.5">
                            {row.unit || "KG"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono text-slate-500 dark:text-slate-300">
                          <div>{Number(row.partyAvailableStock || 0).toFixed(2)}</div>
                          <div className="text-[9px] font-sans text-slate-400 uppercase mt-0.5">
                            {row.unit || "KG"}
                          </div>
                        </td>
                        {isEditing && (
                          <td className="py-2.5 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                            <div>{Number(row.issueQty ?? 0)}</div>
                            <div className="text-[9px] font-sans font-normal text-slate-400 uppercase mt-0.5">
                              {row.unit || "KG"}
                            </div>
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-left">
                          {editingAlterationIdx === idx ? (
                            <input
                              type="number"
                              step="any"
                              autoFocus
                              onBlur={() => setEditingAlterationIdx(null)}
                              value={row.alteration ?? 0}
                              onChange={(e) =>
                                updateMaterialRow(idx, {
                                  alteration: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-16 h-8 px-1.5 text-xs text-right font-mono font-bold rounded-lg border border-[#E8C16D] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditingAlterationIdx(idx)}
                              title={`Alteration: ${row.alteration ?? 0}`}
                              className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#080B11] text-slate-500 dark:text-slate-300 hover:border-[#E8C16D] hover:text-[#B88728] dark:hover:text-[#E8C16D] cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-left">
                          <button
                            type="button"
                            onClick={() => removeMaterialRow(idx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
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
          </section>

          {/* 4. Bottom Footer Bar */}
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
                <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-xs">
                  <label className="font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    Remarks.
                  </label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Write remarks"
                    className="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    Prepared By.
                  </label>
                  <input
                    type="text"
                    value={preparedBy}
                    onChange={(e) => setPreparedBy(e.target.value)}
                    placeholder="Prepared By"
                    className="h-10 sm:h-11 w-36 px-3 text-xs font-semibold rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    Exp. Required Date.
                  </label>
                  <div className="w-36">
                    <DatePicker
                      allowInput
                      value={expReqDate}
                      onChange={(_, str) => setExpReqDate(str || todayIso())}
                      placeholder="YYYY-MM-DD"
                      dateFormat="yyyy-MM-dd"
                      className="w-full"
                      buttonClassName="h-10 sm:h-11 px-2.5 rounded-2xl text-xs font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                {isEditing && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    disabled={deleting || saving}
                    className="inline-flex items-center justify-center gap-2 h-10 sm:h-11 px-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{deleting ? "Deleting..." : "Delete"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || deleting}
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto h-10 sm:h-11 px-6 rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] font-bold text-xs sm:text-sm transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {isEditing ? (
                    <Save className="w-4 h-4" />
                  ) : (
                    <Plus className="w-4 h-4 stroke-[3]" />
                  )}
                  <span>{saving ? "Saving..." : isEditing ? "Update" : "Save"}</span>
                </button>
              </div>
            </div>
          </section>
          </div>

          {/* 5. Slide-over Party Details Drawer (Worksite Type + Select Master) */}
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
            <div className="flex items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white tracking-tight whitespace-nowrap">
                Party Details
              </h2>

              <div className="flex items-center gap-1.5 sm:gap-2 ml-auto shrink-0">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Worksite Type
                </span>
                <ThemeSelectDropdown
                  value={worksiteType}
                  onChange={setWorksiteType}
                  options={WORKSITE_OPTIONS}
                  usePortal
                  className="w-24 sm:w-28"
                  buttonClassName="w-full justify-between h-8 px-2 sm:px-2.5 text-xs font-semibold rounded-xl border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#171C28] text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setPartyDrawerOpen(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-6 space-y-4 custom-scrollbar">
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3.5 sm:p-4 space-y-3.5">
                <div className="space-y-1.5 relative" ref={partyDropdownRef}>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Select Master
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <button
                        type="button"
                        onClick={() => setPartyDropdownOpen((o) => !o)}
                        className={`w-full h-10 sm:h-11 px-3.5 flex items-center justify-between rounded-2xl border text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer ${
                          partyDropdownOpen
                            ? "border-[#E8C16D] ring-2 ring-[#E8C16D]/30 bg-white dark:bg-[#171C28] text-slate-900 dark:text-white"
                            : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171C28] text-slate-900 dark:text-white"
                        }`}
                      >
                        <span className="truncate">
                          {selectedParty ? selectedParty.partyName : "Select..."}
                        </span>
                        <ChevronsUpDown className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLedgerModalOpen(true)}
                      className="h-10 w-10 sm:h-11 sm:w-11 border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#171C28] text-slate-700 dark:text-white hover:bg-slate-50 dark:hover:bg-white/[0.08] rounded-2xl flex items-center justify-center shrink-0 shadow-2xs transition-all cursor-pointer"
                      title="Add New Master / Party"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  </div>

                  {partyDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1 z-50 p-2 bg-white dark:bg-[#171C28] border border-slate-200 dark:border-white/[0.1] rounded-2xl shadow-xl max-h-64 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100">
                      <div className="relative mb-2 shrink-0">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          autoFocus
                          value={partySearch}
                          onChange={(e) => setPartySearch(e.target.value)}
                          placeholder="Search master..."
                          className="w-full h-8 pl-8 pr-3 text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/[0.08] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                        />
                      </div>
                      <div className="overflow-y-auto max-h-48 custom-scrollbar space-y-0.5">
                        {filteredParties.length === 0 ? (
                          <div className="py-4 text-center text-xs text-slate-400">
                            No masters found
                          </div>
                        ) : (
                          filteredParties.map((p) => {
                            const isSelected = partyId === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setPartyId(p.id);
                                  setPartyDropdownOpen(false);
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-left transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold truncate">
                                    {p.partyName}
                                  </p>
                                  <p className="text-[10px] text-slate-400 truncate">
                                    {[p.mobile, p.address].filter(Boolean).join(" • ") || "—"}
                                  </p>
                                </div>
                                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch gap-2.5 sm:gap-3">
                  <div className="h-20 w-full sm:h-auto sm:w-24 rounded-xl bg-white dark:bg-[#1D253B] border border-slate-200 dark:border-white/[0.06] flex items-center justify-center shrink-0 text-slate-700 dark:text-white">
                    <User className="w-8 h-8 sm:w-10 sm:h-10 stroke-[1.5]" />
                  </div>

                  <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1D253B] border border-slate-200 dark:border-white/[0.06] min-w-0">
                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Name
                      </p>
                      <p className="font-bold text-slate-900 dark:text-white break-words sm:truncate mt-0.5">
                        {selectedParty?.partyName || "—"}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1D253B] border border-slate-200 dark:border-white/[0.06] min-w-0">
                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Mobile
                      </p>
                      <p className="font-mono font-semibold text-slate-700 dark:text-slate-300 break-words sm:truncate mt-0.5">
                        {selectedParty?.mobile || "—"}
                      </p>
                    </div>
                    <div className="sm:col-span-2 p-2.5 rounded-xl bg-white dark:bg-[#1D253B] border border-slate-200 dark:border-white/[0.06] min-w-0">
                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Address
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 break-words sm:truncate mt-0.5">
                        {selectedParty?.address || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Lots Table inside Party Details Drawer (shown when party is selected) */}
              {selectedParty && (
                <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3 sm:p-4 space-y-3">
                  <div className="flex items-center justify-end gap-2">
                    <div className="relative flex-1 max-w-xs">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={drawerLotSearch}
                        onChange={(e) => setDrawerLotSearch(e.target.value)}
                        placeholder="Global search..."
                        className="w-full h-10 sm:h-11 pl-9 pr-3.5 text-xs sm:text-sm rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-900 dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden">
                    <div className="max-h-60 overflow-y-auto custom-scrollbar">
                      <table className="w-full text-left border-collapse text-xs font-sans">
                        <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] sticky top-0 z-10">
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-10">No.</th>
 <th className="py-2.5 sm:py-3 px-2 w-8 text-center">
 <CircleSelectButton
 ariaLabel="Select all lots"
 disabled={lots.length === 0}
 checked={
 lots.length > 0 &&
 selectedDrawerLots.length === lots.length
 }
 onClick={() => {
 if (lots.length > 0 && selectedDrawerLots.length === lots.length) {
 setSelectedDrawerLots([]);
 } else {
 setSelectedDrawerLots(lots.map((l) => l.lotNo));
 }
 }}
 />
 </th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">Lot No.</th>
 <th className="py-2.5 sm:py-3 px-2.5 whitespace-nowrap text-left">Date.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left whitespace-nowrap">Qty.</th>
 </tr>
 </thead>
                        <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                          {(() => {
                            const q = drawerLotSearch.trim().toLowerCase();
                            const visibleLots = q
                              ? lots.filter(
                                  (l) =>
                                    l.lotNo.toLowerCase().includes(q) ||
                                    (l.productSku || "").toLowerCase().includes(q)
                                )
                              : lots;
                            if (visibleLots.length === 0) {
                              return (
                                <tr>
                                  <td
                                    colSpan={5}
                                    className="py-8 text-center text-xs text-slate-400"
                                  >
                                    No cutting lots available
                                  </td>
                                </tr>
                              );
                            }
                            return visibleLots.map((l, idx) => {
                              const checked = selectedDrawerLots.includes(l.lotNo);
                              const dStr = l.startDate
                                ? (() => {
                                    const d = new Date(l.startDate);
                                    if (Number.isNaN(d.getTime())) return "-";
                                    const pad = (n: number) =>
                                      String(n).padStart(2, "0");
                                    return `${pad(d.getDate())}-${pad(
                                      d.getMonth() + 1
                                    )}-${d.getFullYear()}`;
                                  })()
                                : "-";
                              return (
                                <tr
                                  key={l.lotNo}
                                  onClick={() => {
                                    setSelectedDrawerLots((prev) =>
                                      prev.includes(l.lotNo)
                                        ? prev.filter((x) => x !== l.lotNo)
                                        : [...prev, l.lotNo]
                                    );
                                  }}
                                  className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.03] cursor-pointer"
                                >
                                  <td className="py-2 px-2.5 text-left font-mono text-slate-500">
                                    {idx + 1}
                                  </td>
                                  <td
                                    className="py-2 px-2 text-center"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <CircleSelectButton
                                      checked={checked}
                                      onClick={() => {
                                        if (!checked) {
                                          setSelectedDrawerLots((prev) =>
                                            prev.includes(l.lotNo)
                                              ? prev
                                              : [...prev, l.lotNo]
                                          );
                                        } else {
                                          setSelectedDrawerLots((prev) =>
                                            prev.filter((x) => x !== l.lotNo)
                                          );
                                        }
                                      }}
                                    />
                                  </td>
                                  <td className="py-2 px-2.5 text-left">
                                    <div className="font-mono font-bold text-slate-900 dark:text-white">
                                      {l.lotNo}
                                    </div>
                                    {l.productSku && (
                                      <div className="text-[10px] font-mono text-slate-400 truncate max-w-[200px]">
                                        SKU. {l.productSku}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2 px-2.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap text-left">
                                    {dStr}
                                  </td>
                                  <td className="py-2 px-2.5 text-left font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                    <div>{l.totalQty || 0}</div>
                                    <div className="text-[9px] text-slate-400">
                                      PCS
                                    </div>
                                  </td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedDrawerLots.length > 0) {
                      handleSelectLots(selectedDrawerLots);
                    }
                    setPartyDrawerOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>OK</span>
                </button>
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
          setParties((prev) => [formatted, ...prev.filter((p) => p.id !== formatted.id)]);
          setPartyId(newParty.id);
          setLedgerModalOpen(false);
        }}
      />

      <DeleteConfirmModal
        open={confirmDeleteOpen}
        title="Delete Cutting Order"
        itemLabel={orderNo}
        loading={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </DashboardLayout>
  );
}
