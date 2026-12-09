"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronsUpDown,
  ClipboardList,
  Eye,
  Pencil,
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
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import {
  StockTransferItem,
  StnLotOption,
  StnMaterialOption,
  StnPartyOption,
  stockTransferOrderService,
} from "./services/stockTransferOrder.service";

function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function CreateStockTransferOrderView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get("id");
  const isViewMode = searchParams.get("mode") === "view";
  const isEditing = Boolean(orderId) && !isViewMode;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [stnOrderNo, setStnOrderNo] = useState("STNO/2026-2027/1");
  const [orderDate, setOrderDate] = useState(todayIso);
  const [expReqDate, setExpReqDate] = useState(todayIso);
  const [department, setDepartment] = useState("");
  const [lotNo, setLotNo] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("OrderOS User");

  // Slide-over Party Details Drawer
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [partyDropdownOpen, setPartyDropdownOpen] = useState(false);
  const [partySearch, setPartySearch] = useState("");
  const [partyId, setPartyId] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const partyDropdownRef = useRef<HTMLDivElement>(null);

  const [materials, setMaterials] = useState<StnMaterialOption[]>([]);
  const [parties, setParties] = useState<StnPartyOption[]>([]);
  const [lots, setLots] = useState<StnLotOption[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [items, setItems] = useState<StockTransferItem[]>([]);

  const loadMeta = useCallback(async () => {
    try {
      setLoading(true);
      const data = await stockTransferOrderService.getAll();
      setMaterials(data.materials || []);
      setParties(data.parties || []);
      setLots(data.lots || []);
      setDepartments(data.departments || []);

      if (orderId) {
        const existing = (data.orders || []).find((o) => o.id === orderId);
        if (existing) {
          setStnOrderNo(existing.stnOrderNo);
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
          setDepartment(existing.department || "");
          setLotNo(existing.lotNo || "");
          setReferenceNo(existing.referenceNo || "");
          setPartyId(existing.partyId || "");
          setItems(Array.isArray(existing.items) ? existing.items : []);
          setRemarks(existing.remarks || "");
          setPreparedBy(existing.preparedBy || data.preparedBy || "OrderOS User");
        } else {
          toast.error("Stock transfer order not found.");
        }
      } else {
        setStnOrderNo(data.nextStnOrderNo || "STNO/2026-2027/1");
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
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const deptOptions: ThemeSelectOption[] = useMemo(
    () => departments.map((d) => ({ value: d, label: d })),
    [departments]
  );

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

  const selectedLot = useMemo(
    () => lots.find((l) => l.lotNo === lotNo) || null,
    [lots, lotNo]
  );

  const addRow = () => {
    setItems((prev) => [
      ...prev,
      {
        materialId: "",
        materialName: "",
        rate: 0,
        quantity: 0,
        realStock: 0,
        availableStock: 0,
        partyAvailableStock: 0,
        unit: "Pcs",
        amount: 0,
      },
    ]);
  };

  const handleSelectMaterial = (idx: number, matId: string) => {
    const mat = materials.find((m) => m.id === matId);
    if (!mat) return;
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const rate = mat.rate || 0;
        const amount = Number((rate * (row.quantity || 0)).toFixed(2));
        return {
          ...row,
          materialId: mat.id,
          materialName: mat.materialName,
          rate,
          realStock: mat.realStock,
          availableStock: mat.availableStock,
          unit: mat.unit || "Pcs",
          amount,
        };
      })
    );
  };

  const updateRowField = (idx: number, patch: Partial<StockTransferItem>) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        next.amount = Number(
          ((Number(next.rate) || 0) * (Number(next.quantity) || 0)).toFixed(2)
        );
        return next;
      })
    );
  };

  const removeRow = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const totals = useMemo(() => {
    let totalQty = 0;
    let totalAmt = 0;
    for (const it of items) {
      totalQty += Number(it.quantity) || 0;
      totalAmt += Number(it.amount) || 0;
    }
    return { totalQty, totalAmt };
  }, [items]);

  const handleCreate = async () => {
    const validItems = items.filter((it) => it.materialName.trim() !== "");
    if (validItems.length === 0) {
      toast.error("Please add at least one material in Order Details.");
      return;
    }
    if (totals.totalQty <= 0) {
      toast.error("Please enter quantity greater than 0.");
      return;
    }

    try {
      setSaving(true);
      const payload = {
        stnOrderNo,
        orderDate: orderDate
          ? new Date(`${orderDate}T00:00:00`).toISOString()
          : new Date().toISOString(),
        expReqDate: expReqDate
          ? new Date(`${expReqDate}T00:00:00`).toISOString()
          : null,
        department,
        lotNo,
        productSku: selectedLot?.productSku || "",
        referenceNo,
        partyId: selectedParty?.id || null,
        partyName: selectedParty?.partyName || null,
        partyMobile: selectedParty?.mobile || null,
        partyAddress: selectedParty?.address || null,
        partyGstin: selectedParty?.gstin || null,
        items: validItems,
        remarks,
        preparedBy,
      };
      if (isEditing && orderId) {
        await stockTransferOrderService.update(orderId, payload);
        toast.success(`Stock Transfer Order ${stnOrderNo} updated.`);
      } else {
        await stockTransferOrderService.create(payload);
        toast.success(`Stock Transfer Order ${stnOrderNo} created.`);
      }
      router.push("/dashboard/production/stock-transfer-order");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Stock Transfer Order");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Create Stock Transfer Order">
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
                  Order [ Stock Transfer ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Production • Stock Transfer Order
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto sm:ml-auto">
              <button
                type="button"
                onClick={() =>
                  router.push("/dashboard/production/stock-transfer-order")
                }
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/20 active:scale-[0.98] cursor-pointer min-h-[40px] w-full sm:w-auto whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span>Back to List</span>
              </button>

              <div className="h-10 sm:h-11 px-2 sm:px-3.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-[10.5px] sm:text-sm flex items-center justify-center whitespace-nowrap select-all w-full sm:w-auto">
                {stnOrderNo}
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

              {isViewMode ? (
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      `/dashboard/production/stock-transfer-order/create?id=${orderId}`
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-3 sm:px-6 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-md hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer min-h-[40px] w-full sm:w-auto shrink-0"
                >
                  <Pencil className="w-4 h-4" />
                  <span>Edit Order</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-3 sm:px-6 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-md hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer min-h-[40px] w-full sm:w-auto shrink-0 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {saving
                      ? "Saving..."
                      : isEditing
                      ? "Update Order"
                      : "Save Order"}
                  </span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* 2. Meta Bar */}
        <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 xl:gap-4 min-w-0 w-full sm:w-auto">
              <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap w-24 sm:w-auto shrink-0">
                  Department
                </label>
                <ThemeSelectDropdown
                  value={department}
                  onChange={setDepartment}
                  options={deptOptions}
                  placeholder="Select Department"
                  searchable
                  searchPlaceholder="Search department..."
                  usePortal
                  className="flex-1 sm:flex-none sm:w-36 xl:w-44 min-w-0"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-2.5 sm:px-3 text-xs font-semibold rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap w-24 sm:w-auto shrink-0">
                  Lots
                </label>
                <ThemeSelectDropdown
                  value={lotNo}
                  onChange={setLotNo}
                  options={lotOptions}
                  placeholder={lots.length === 0 ? "No lots" : "Select Lot"}
                  searchable
                  searchPlaceholder="Search lot..."
                  usePortal
                  className="flex-1 sm:flex-none sm:w-28 xl:w-36 min-w-0"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-2.5 sm:px-3 text-xs font-semibold rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap w-24 sm:w-auto shrink-0">
                  Reference No.
                </label>
                <input aria-label="Reference No."
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="Reference No."
                  className="h-10 sm:h-11 flex-1 sm:flex-none sm:w-28 md:w-32 xl:w-40 min-w-0 px-2.5 sm:px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
              <button
                type="button"
                onClick={() => setPartyDrawerOpen(true)}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 sm:h-11 px-4 rounded-2xl text-xs font-bold transition-all shadow-xs active:scale-[0.98] cursor-pointer ${
                  selectedParty
                    ? "bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/30"
                    : "border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/20"
                }`}
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[180px]">
                  {selectedParty ? selectedParty.partyName : "Select Party"}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* 3. Main Content Area (Scoped for Slide-over Party Details Drawer) */}
        <div
          className={`relative min-w-0 w-full overflow-x-clip space-y-4 ${
            partyDrawerOpen ? "min-h-[calc(100vh-235px)] sm:min-h-[580px]" : ""
          }`}
        >
          {/* Items Table Card */}
          <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 shadow-sm space-y-4">
            <div className="w-full overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
              <table className="w-full text-left border-collapse min-w-[780px] font-sans">
                <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
 <th className="py-2.5 sm:py-3 px-3 text-left w-12">No.</th>
 <th className="py-2.5 sm:py-3 px-3 min-w-[220px] text-left">Material Name.</th>
 <th className="py-2.5 sm:py-3 px-3 w-28 text-left">Rate.</th>
 <th className="py-2.5 sm:py-3 px-3 w-28 text-left">Quantity.</th>
 <th className="py-2.5 sm:py-3 px-3 w-24 text-left">Real Stock.</th>
 <th className="py-2.5 sm:py-3 px-3 w-28 text-left">Available Stock.</th>
 <th className="py-2.5 sm:py-3 px-3 w-32 text-left">Party Available Stock.</th>
 <th className="py-2.5 sm:py-3 px-3 w-20 text-left">Unit.</th>
 <th className="py-2.5 sm:py-3 px-3 w-28 text-left">Amount.</th>
 <th className="py-2.5 sm:py-3 px-3 w-12 text-left">Del.</th>
 </tr>
 </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                  {loading ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-400">
                        Loading materials...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
                          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                            <ClipboardList className="h-6 w-6" />
                          </div>
                          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            No data available
                          </p>
                          <p className="text-xs text-slate-400">
                            Click &ldquo;+ Add&rdquo; to add items to this order.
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
                        <td className="py-2 px-3 text-left font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-3 text-left">
                          <div className="w-full min-w-[200px]">
                            <ThemeSelectDropdown
                              value={row.materialId || ""}
                              onChange={(v) => handleSelectMaterial(idx, v)}
                              options={materialOptions}
                              placeholder="Select Material..."
                              searchable
                              searchPlaceholder="Search material..."
                              usePortal
                              className="w-full"
                              buttonClassName="w-full justify-between h-8 px-2.5 text-xs rounded-xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                            />
                          </div>
                        </td>
                        <td className="py-2 px-3 text-left">
                          <input aria-label="Enter number"
                            type="number"
                            min={0}
                            step="0.01"
                            value={row.rate}
                            onChange={(e) =>
                              updateRowField(idx, {
                                rate: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-24 h-8 px-2 text-xs text-right font-mono font-bold rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-3 text-left">
                          <input aria-label="Enter number"
                            type="number"
                            min={0}
                            step="any"
                            value={row.quantity}
                            onChange={(e) =>
                              updateRowField(idx, {
                                quantity: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-24 h-8 px-2 text-xs text-right font-mono font-bold rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2 px-3 text-left font-mono text-slate-500">
                          {row.realStock.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-left font-mono text-slate-500">
                          {row.availableStock.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-left font-mono text-slate-500">
                          {row.partyAvailableStock.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-left font-mono text-slate-600 dark:text-slate-300">
                          {row.unit}
                        </td>
                        <td className="py-2 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                          ₹ {Number(row.amount || 0).toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-left">
                          <button
                            type="button"
                            onClick={() => removeRow(idx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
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

            {/* + Add & Totals Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {!isViewMode && (
                  <button
                    type="button"
                    onClick={addRow}
                    className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] text-xs font-bold hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs whitespace-nowrap">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 dark:text-slate-400 font-semibold">
                    Total Qty:
                  </span>
                  <span className="font-mono font-bold text-sm text-[#0A0E1A] dark:text-white">
                    {totals.totalQty}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 dark:text-slate-400 font-semibold">
                    Total:
                  </span>
                  <span className="font-mono font-bold text-sm text-[#B88728] dark:text-[#E8C16D]">
                    ₹ {totals.totalAmt.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Bottom Footer Bar */}
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto sm:flex-1 sm:min-w-[240px]">
                <div className="flex items-center gap-2 w-full sm:flex-1 sm:min-w-[200px] sm:max-w-md">
                  <label className="font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    Remarks.
                  </label>
                  <input aria-label="Remarks."
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Remark"
                    className="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto sm:ml-auto">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <label className="font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    Exp. Req. Date
                  </label>
                  <div className="flex-1 sm:flex-none sm:w-36">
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
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E7E0D2]/60 dark:border-white/[0.06]">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label className="font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  Prepared By.
                </label>
                <input aria-label="Prepared By."
                  type="text"
                  value={preparedBy}
                  readOnly
                  className="h-10 sm:h-11 flex-1 sm:flex-none sm:w-36 px-3 text-xs font-bold rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.04] text-[#B88728] dark:text-[#E8C16D] outline-none cursor-not-allowed"
                />
              </div>

              {!isViewMode && (
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto h-10 sm:h-11 px-6 rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] font-bold text-xs sm:text-sm transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>
                    {saving ? "Saving..." : isEditing ? "Update" : "Save"}
                  </span>
                </button>
              )}
            </div>
          </section>

          {/* 5. Slide-over Party Details Drawer */}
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
            <div className="flex items-center justify-between px-5 sm:px-6 pt-5 pb-3 shrink-0">
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Party Details
              </h2>
              <button
                type="button"
                onClick={() => setPartyDrawerOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 pb-6 space-y-4 custom-scrollbar">
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#121620] p-3.5 sm:p-4 space-y-3.5">
                <div className="space-y-1.5 relative" ref={partyDropdownRef}>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Select Party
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
                      title="Add New Party"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  </div>

                  {partyDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1 z-50 p-2 bg-white dark:bg-[#171C28] border border-slate-200 dark:border-white/[0.1] rounded-2xl shadow-xl max-h-64 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100">
                      <div className="relative mb-2 shrink-0">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input aria-label="Search party"
                          type="text"
                          autoFocus
                          value={partySearch}
                          onChange={(e) => setPartySearch(e.target.value)}
                          placeholder="Search party..."
                          className="w-full h-8 pl-8 pr-3 text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-white/[0.08] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                        />
                      </div>
                      <div className="overflow-y-auto max-h-48 custom-scrollbar space-y-0.5">
                        {filteredParties.length === 0 ? (
                          <div className="py-4 text-center text-xs text-slate-400">
                            No parties found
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
                                  setPartyDrawerOpen(false);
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

                {/* Row 2: Avatar Box on Left + 4 Info Cards */}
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
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1D253B] border border-slate-200 dark:border-white/[0.06] min-w-0">
                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Address
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 break-words sm:truncate mt-0.5">
                        {selectedParty?.address || "—"}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1D253B] border border-slate-200 dark:border-white/[0.06] min-w-0">
                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        GST
                      </p>
                      <p className="font-mono font-semibold text-slate-700 dark:text-slate-300 break-words sm:truncate mt-0.5">
                        {selectedParty?.gstin || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setPartyDrawerOpen(false)}
                  className="h-10 sm:h-11 px-5 rounded-2xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold cursor-pointer"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Ledger Book Modal for creating a new party */}
      <LedgerBookModal
        isOpen={ledgerModalOpen}
        onClose={() => setLedgerModalOpen(false)}
        onPartyCreated={(newParty: Party) => {
          const formatted: StnPartyOption = {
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
          setPartyDrawerOpen(false);
        }}
      />
    </DashboardLayout>
  );
}
