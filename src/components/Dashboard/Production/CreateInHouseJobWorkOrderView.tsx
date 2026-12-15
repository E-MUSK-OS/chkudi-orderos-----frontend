"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  Eye,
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
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import {
  inHouseJobWorkOrderService,
  type IHJWOConsumptionRow,
  type IHJWOItemRow,
  type IHJWOPartyOption,
} from "./services/inHouseJobWorkOrder.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const field =
  "h-9 w-full rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";

const PROCESS_OPTIONS = [
  { value: "Pocketing", label: "Pocketing" },
  { value: "Embroidery", label: "Embroidery" },
  { value: "Printing", label: "Printing" },
  { value: "Fusing", label: "Fusing" },
  { value: "Piping", label: "Piping" },
  { value: "Pleating", label: "Pleating" },
  { value: "Other", label: "Other" },
];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function fmtQty(n: number): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function CreateInHouseJobWorkOrderView() {
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("id");
  const isEditing = Boolean(editId);

  const [saving, setSaving] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);

  const [parties, setParties] = useState<IHJWOPartyOption[]>([]);
  const [orderNo, setOrderNo] = useState("");
  const [orderDate, setOrderDate] = useState(todayIso());
  const [expRequiredDate, setExpRequiredDate] = useState(todayIso());
  const [processName, setProcessName] = useState("");
  const [worksiteType, setWorksiteType] = useState("In House");
  const [partyId, setPartyId] = useState("");
  const [items, setItems] = useState<IHJWOItemRow[]>([]);
  const [consumption, setConsumption] = useState<IHJWOConsumptionRow[]>([]);
  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("");

  const loadData = useCallback(async () => {
    try {
      const data = await inHouseJobWorkOrderService.getAll();
      setParties(Array.isArray(data.parties) ? data.parties : []);
      setOrderNo(data.nextOrderNo || "");
      setPreparedBy(data.preparedBy || "");

      if (editId) {
        const rec = (data.records || []).find((r) => r.id === editId);
        if (!rec) {
          toast.error("Job Work Order not found.");
          return;
        }
        setOrderNo(rec.orderNo);
        const dt = new Date(rec.orderDate);
        if (!Number.isNaN(dt.getTime())) {
          setOrderDate(
            `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
              dt.getDate()
            ).padStart(2, "0")}`
          );
        }
        if (rec.expRequiredDate) {
          const edt = new Date(rec.expRequiredDate);
          if (!Number.isNaN(edt.getTime())) {
            setExpRequiredDate(
              `${edt.getFullYear()}-${String(edt.getMonth() + 1).padStart(2, "0")}-${String(
                edt.getDate()
              ).padStart(2, "0")}`
            );
          }
        }
        setProcessName(rec.processName || "");
        setPartyId(rec.partyId || "");
        setItems(Array.isArray(rec.items) ? rec.items : []);
        setConsumption(Array.isArray(rec.consumptionDetails) ? rec.consumptionDetails : []);
        setRemarks(rec.remarks || "");
        setPreparedBy(rec.preparedBy || data.preparedBy || "");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load data.");
    }
  }, [editId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load masters on mount.
    void loadData();
    if (!editId) {
      const frame = window.requestAnimationFrame(() => setDrawerOpen(true));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [loadData, editId]);

  const selectedParty = useMemo(
    () => parties.find((p) => p.id === partyId) || null,
    [parties, partyId]
  );

  const partyOptions = useMemo(
    () => [
      { value: "", label: "Select..." },
      ...parties.map((p) => ({ value: p.id, label: p.partyName })),
    ],
    [parties]
  );

  const totalOrderQty = useMemo(
    () => items.reduce((s, it) => s + Number(it.orderQty || 0), 0),
    [items]
  );

  const addItemRow = () => {
    const rowId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setItems((prev) => [
      ...prev,
      {
        id: rowId,
        designSku: "",
        unit: "PCS",
        realStock: 0,
        availableStock: 0,
        orderQty: 0,
        rate: 0,
        amount: 0,
      },
    ]);
  };

  const updateItem = (id: string, patch: Partial<IHJWOItemRow>) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, ...patch };
        next.amount = Number((Number(next.orderQty || 0) * Number(next.rate || 0)).toFixed(2));
        return next;
      })
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((row) => row.id !== id));
  };

  const updateConsumption = (id: string, patch: Partial<IHJWOConsumptionRow>) => {
    setConsumption((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleSave = async () => {
    if (!selectedParty?.partyName) {
      setDrawerOpen(true);
      toast.error("Select a party before saving.");
      return;
    }
    if (!items.length || totalOrderQty <= 0) {
      toast.error("Add at least one order item with Order Qty > 0.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        orderNo: orderNo || undefined,
        orderDate,
        expRequiredDate: expRequiredDate || null,
        processName: processName || "Pocketing",
        processType: "Process Trim",
        partyId: selectedParty.id,
        partyName: selectedParty.partyName,
        partyMobile: selectedParty.mobile,
        partyAddress: selectedParty.address,
        items,
        consumptionDetails: consumption,
        remarks,
        preparedBy,
        status: "Pending",
      };
      const saved =
        isEditing && editId
          ? await inHouseJobWorkOrderService.update(editId, payload)
          : await inHouseJobWorkOrderService.create(payload);
      toast.success(`${isEditing ? "Updated" : "Saved"} ${saved.orderNo}`);
      router.push("/dashboard/production/in-house/job-work/order");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save Job Work Order.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Order [ Job Work - In House ]">
      <div className="space-y-3.5 font-sans min-w-0 w-full">
        {/* Top Header Card */}
        <section className={`${panel} p-3.5 sm:p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <ClipboardList className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg sm:text-xl font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  {isEditing ? "Edit Order [ Job Work - In House ]" : "Order [ Job Work - In House ]"}
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  Manage in house job work order.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/job-work/order")}
                className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs sm:text-sm font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to List</span>
              </button>
              <span className="inline-flex h-10 items-center rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] px-3.5 font-mono text-xs sm:text-sm font-bold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                {orderNo || "IHJWO/—"}
              </span>
              <DatePicker
                allowInput
                value={orderDate}
                onChange={(_, str) => setOrderDate(str || todayIso())}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-36"
                buttonClassName="h-10 rounded-2xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
              />
            </div>
          </div>
        </section>

        {/* Sub-header Bar */}
        <section className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Process</span>
            <ThemeSelectDropdown
              value={processName}
              onChange={setProcessName}
              options={PROCESS_OPTIONS}
              placeholder="Select Process"
              usePortal
              className="w-44"
              buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{selectedParty?.partyName || "Select Party"}</span>
          </button>
        </section>

        {/* Main Content + Slide-over Party Details Drawer */}
        <div className="relative overflow-x-clip space-y-3.5">
          {/* Order Detail Table */}
          <section className={`${panel} p-4 sm:p-5`}>
            <h2 className="mb-3 text-sm font-bold text-[#0A0E1A] dark:text-white">
              Order Detail.
            </h2>
            <div className="overflow-x-auto custom-scrollbar rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
              <table className="w-full min-w-[940px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="w-12 px-3 py-2.5 text-center">No.</th>
                    <th className="w-64 px-3 py-2.5">Design Material SKU.</th>
                    <th className="w-24 px-3 py-2.5">Unit.</th>
                    <th className="w-28 px-3 py-2.5 text-right">Real Stock.</th>
                    <th className="w-32 px-3 py-2.5 text-right">Available Stock.</th>
                    <th className="w-28 px-3 py-2.5 text-right">Order Qty.</th>
                    <th className="w-28 px-3 py-2.5 text-right">Rate.</th>
                    <th className="w-28 px-3 py-2.5 text-right">Amount.</th>
                    <th className="w-12 px-2 py-2.5 text-center" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-16 text-center text-slate-400">
                        <div className="flex flex-col items-center gap-2">
                          <span className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                            <ClipboardList className="h-5 w-5" />
                          </span>
                          <span className="text-xs font-semibold">No data available</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    items.map((row, idx) => (
                      <tr key={row.id}>
                        <td className="px-3 py-2 text-center font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            value={row.designSku}
                            onChange={(e) => updateItem(row.id, { designSku: e.target.value })}
                            placeholder="e.g. Pocketing-1-White"
                            className={`${field} h-8 max-w-[240px]`}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            value={row.unit}
                            onChange={(e) => updateItem(row.id, { unit: e.target.value })}
                            className={`${field} h-8`}
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-[#0A0E1A] dark:text-slate-100">
                          {fmtQty(row.realStock)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-[#0A0E1A] dark:text-slate-100">
                          {fmtQty(row.availableStock)}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.orderQty}
                            onChange={(e) =>
                              updateItem(row.id, { orderQty: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className={`${field} h-8 text-right font-mono`}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.rate}
                            onChange={(e) =>
                              updateItem(row.id, { rate: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className={`${field} h-8 text-right font-mono`}
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                          ₹ {fmtQty(row.amount)}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => removeItem(row.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={addItemRow}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
              <div className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                Total Order Quantity:{" "}
                <span className="font-mono text-[#B88728] dark:text-[#E8C16D]">
                  {fmtQty(totalOrderQty)}
                </span>
              </div>
            </div>
          </section>

          {/* Bottom Split: Material Consumption Detail & Required Material Estimate */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            <section className={`${panel} p-4`}>
              <h3 className="mb-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white">
                Material Consumption Detail.
              </h3>
              <div className="overflow-x-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F5E6BE] bg-[#FEFAEE] text-[10px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                      <th className="w-10 px-2 py-2 text-center">No.</th>
                      <th className="px-2 py-2">Design Material.</th>
                      <th className="px-2 py-2">Material Name.</th>
                      <th className="px-2 py-2">Color.</th>
                      <th className="px-2 py-2 text-right">Consumption Rate.</th>
                      <th className="px-2 py-2">Width.</th>
                      <th className="px-2 py-2">GSM.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                    {consumption.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-400">
                          No data available
                        </td>
                      </tr>
                    ) : (
                      consumption.map((c, idx) => (
                        <tr key={c.id}>
                          <td className="px-2 py-2 text-center font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              value={c.designMaterial}
                              onChange={(e) =>
                                updateConsumption(c.id, { designMaterial: e.target.value })
                              }
                              className="h-7 w-full rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs outline-none dark:border-white/[0.1] dark:bg-[#080B11]"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              value={c.materialName}
                              onChange={(e) =>
                                updateConsumption(c.id, { materialName: e.target.value })
                              }
                              className="h-7 w-full rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs outline-none dark:border-white/[0.1] dark:bg-[#080B11]"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              value={c.color}
                              onChange={(e) => updateConsumption(c.id, { color: e.target.value })}
                              className="h-7 w-20 rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs outline-none dark:border-white/[0.1] dark:bg-[#080B11]"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={c.consumptionRate}
                              onChange={(e) =>
                                updateConsumption(c.id, {
                                  consumptionRate: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="h-7 w-20 rounded-lg border border-[#E7E0D2] bg-white px-2 text-right font-mono text-xs outline-none dark:border-white/[0.1] dark:bg-[#080B11]"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              value={c.width}
                              onChange={(e) => updateConsumption(c.id, { width: e.target.value })}
                              className="h-7 w-16 rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs outline-none dark:border-white/[0.1] dark:bg-[#080B11]"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              value={c.gsm}
                              onChange={(e) => updateConsumption(c.id, { gsm: e.target.value })}
                              className="h-7 w-16 rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs outline-none dark:border-white/[0.1] dark:bg-[#080B11]"
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={`${panel} p-4`}>
              <h3 className="mb-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white">
                Required Material Estimate.
              </h3>
              <div className="overflow-x-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full min-w-[480px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F5E6BE] bg-[#FEFAEE] text-[10px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                      <th className="w-10 px-2 py-2 text-center">No.</th>
                      <th className="px-2 py-2">Material Name.</th>
                      <th className="px-2 py-2 text-right">Required Qty.</th>
                      <th className="px-2 py-2 text-right">Party Available Stock.</th>
                      <th className="px-2 py-2 text-right">Real Stock.</th>
                      <th className="px-2 py-2 text-right">Available Stock.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                    {consumption.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          Order Record Not Found
                        </td>
                      </tr>
                    ) : (
                      consumption.map((c, idx) => (
                        <tr key={`est-${c.id}`}>
                          <td className="px-2 py-2 text-center font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="px-2 py-2 font-semibold">{c.materialName || "-"}</td>
                          <td className="px-2 py-2 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                            {fmtQty(totalOrderQty * Number(c.consumptionRate || 0))}
                          </td>
                          <td className="px-2 py-2 text-right font-mono">
                            {fmtQty(c.partyAvailableStock)}
                          </td>
                          <td className="px-2 py-2 text-right font-mono">{fmtQty(c.realStock)}</td>
                          <td className="px-2 py-2 text-right font-mono">
                            {fmtQty(c.availableStock)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Slide-over Party Details Drawer */}
          <div
            className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/20 backdrop-blur-sm transition-opacity duration-300 dark:bg-black/60 ${
              drawerOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
            onMouseDown={() => setDrawerOpen(false)}
          />
          <aside
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-in-out overflow-hidden dark:border-white/[0.08] dark:bg-[#0B0E14] ${
              drawerOpen ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <h2 className="text-sm sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">
                Party Details
              </h2>
              <div className="flex items-center gap-2">
                <span className="whitespace-nowrap text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Worksite Type
                </span>
                <ThemeSelectDropdown
                  value={worksiteType}
                  onChange={setWorksiteType}
                  options={[
                    { value: "In House", label: "In House" },
                    { value: "Out Side", label: "Out Side" },
                  ]}
                  usePortal
                  className="w-28 sm:w-32"
                  buttonClassName="h-8 sm:h-8 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close party details"
                  className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.06] dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="px-3 sm:px-6 pb-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              <div className="rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] p-3.5 sm:p-4 space-y-3.5 dark:border-white/[0.08] dark:bg-[#121620]">
                <div className="flex items-center gap-2.5">
                  <span className="whitespace-nowrap text-xs font-bold text-[#0A0E1A] dark:text-white">
                    Select Master
                  </span>
                  <ThemeSelectDropdown
                    value={partyId}
                    onChange={setPartyId}
                    options={partyOptions}
                    placeholder="Select..."
                    searchable
                    searchPlaceholder="Search master..."
                    usePortal
                    className="flex-1 min-w-0"
                    buttonClassName="h-9 sm:h-10 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setLedgerOpen(true)}
                    title="Add Master / Party"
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
                      <p className="truncate font-bold mt-0.5">{selectedParty?.partyName || "—"}</p>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                      <span className="text-[10px] text-slate-400">Mobile</span>
                      <p className="truncate font-bold mt-0.5">{selectedParty?.mobile || "—"}</p>
                    </div>
                    <div className="col-span-2 rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                      <span className="text-[10px] text-slate-400">Address</span>
                      <p className="line-clamp-2 font-semibold mt-0.5">{selectedParty?.address || "—"}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Bottom Footer Bar */}
        <section className={`${panel} px-4 py-3 flex flex-wrap items-center gap-3`}>
          <label className="flex min-w-[200px] items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
            <span className="whitespace-nowrap">Remarks.</span>
            <input
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Write remarks"
              className={`${field} w-full sm:w-72 md:w-80`}
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
            <span className="whitespace-nowrap">Prepared By.</span>
            <input
              value={preparedBy}
              onChange={(e) => setPreparedBy(e.target.value)}
              className={`${field} w-48`}
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
            <span className="whitespace-nowrap">Exp. Required Date.</span>
            <DatePicker
              allowInput
              value={expRequiredDate}
              onChange={(_, str) => setExpRequiredDate(str || todayIso())}
              placeholder="YYYY-MM-DD"
              dateFormat="yyyy-MM-dd"
              className="w-44"
              buttonClassName="h-9 rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </label>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="ml-auto inline-flex h-10 items-center gap-2 rounded-2xl bg-[#E8C16D] px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm hover:bg-[#d4af5a] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : isEditing ? "Update" : "Save"}</span>
          </button>
        </section>
      </div>

      <LedgerBookModal
        isOpen={ledgerOpen}
        onClose={() => setLedgerOpen(false)}
        onPartyCreated={(newParty: Party) => {
          const formatted: IHJWOPartyOption = {
            id: newParty.id,
            partyName: newParty.partyName,
            mobile: newParty.phone || "",
            address: [newParty.addressLine1, newParty.addressLine2, newParty.city, newParty.state]
              .filter(Boolean)
              .join(", "),
          };
          setParties((cur) => [...cur, formatted]);
          setPartyId(formatted.id);
          setLedgerOpen(false);
        }}
      />
    </DashboardLayout>
  );
}
