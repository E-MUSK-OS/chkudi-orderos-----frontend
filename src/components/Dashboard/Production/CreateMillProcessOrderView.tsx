"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  Eye,
  Factory,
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
  millProcessOrderService,
  type MPOConsumptionRow,
  type MPOItemRow,
  type MPOMaterialOption,
  type MPOPartyOption,
  type MPOStnOption,
} from "./services/millProcessOrder.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const cellInput =
  "h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";

const MILL_PROCESS_OPTIONS = [
  { value: "Dyeing", label: "Dyeing" },
  { value: "Printing", label: "Printing" },
  { value: "Bleaching", label: "Bleaching" },
  { value: "Washing", label: "Washing" },
  { value: "Finishing", label: "Finishing" },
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

function makeEmptyItem(): MPOItemRow {
  return {
    id: `mpo-item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    designMaterial: "",
    color: "",
    stnNo: "",
    lotNo: "",
    realStock: 0,
    availableStock: 0,
    requiredQty: 0,
    shrinkPercent: 0,
    orderQty: 0,
    unit: "",
  };
}

export default function CreateMillProcessOrderView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [orderNo, setOrderNo] = useState("");
  const [orderDate, setOrderDate] = useState(todayIso());
  const [millProcess, setMillProcess] = useState("Dyeing");

  const [parties, setParties] = useState<MPOPartyOption[]>([]);
  const [materials, setMaterials] = useState<MPOMaterialOption[]>([]);
  const [stns, setStns] = useState<MPOStnOption[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGst, setPartyGst] = useState("");

  const [items, setItems] = useState<MPOItemRow[]>([]);
  const [consumptionDetails, setConsumptionDetails] = useState<MPOConsumptionRow[]>(
    []
  );

  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("");
  const [expRequiredDate, setExpRequiredDate] = useState(todayIso());
  const [orderStatus, setOrderStatus] = useState("Pending");

  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await millProcessOrderService.getAll();
      setParties(data.parties || []);
      setMaterials(data.materials || []);
      setStns(data.stns || []);

      if (editId) {
        const existing = (data.records || []).find((r) => r.id === editId);
        if (!existing) {
          toast.error("Mill Process Order not found.");
          router.push("/dashboard/production/out-side/mill-process/order");
          return;
        }
        setOrderNo(existing.orderNo);
        setOrderDate(
          existing.orderDate
            ? new Date(existing.orderDate).toISOString().slice(0, 10)
            : todayIso()
        );
        setMillProcess(existing.millProcess || "Dyeing");
        setSelectedPartyId(existing.partyId || "");
        setPartyName(existing.partyName || "");
        setPartyMobile(existing.partyMobile || "");
        setPartyAddress(existing.partyAddress || "");
        setPartyGst(existing.partyGst || "");
        setItems(Array.isArray(existing.items) ? existing.items : []);
        setConsumptionDetails(
          Array.isArray(existing.consumptionDetails) ? existing.consumptionDetails : []
        );
        setRemarks(existing.remarks || "");
        setPreparedBy(existing.preparedBy || data.preparedBy || "");
        setExpRequiredDate(
          existing.expRequiredDate
            ? new Date(existing.expRequiredDate).toISOString().slice(0, 10)
            : todayIso()
        );
        const normalizedStatus = String(existing.orderStatus || "Pending").trim();
        setOrderStatus(
          normalizedStatus.toLowerCase() === "completed" ? "Complete" : normalizedStatus
        );
      } else {
        setOrderNo(data.nextOrderNo || "MPO/2026-2027/1");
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

  const stnOptions = useMemo(
    () => stns.map((s) => ({ value: s.stnNo, label: s.stnNo })),
    [stns]
  );

  const handleSelectMaterial = (rowId: string, selectedLabel: string) => {
    const mat = materials.find((m) => m.label === selectedLabel);
    setItems((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              designMaterial: selectedLabel,
              color: mat?.color || row.color,
              unit: mat?.unit || "",
              realStock: mat ? Number(mat.realStock || 0) : row.realStock,
              availableStock: mat ? Number(mat.availableStock || 0) : row.availableStock,
            }
          : row
      )
    );

    if (selectedLabel) {
      setConsumptionDetails((prev) => {
        const existsIdx = prev.findIndex(
          (c) => c.designMaterial.toLowerCase() === selectedLabel.toLowerCase()
        );
        const newRow: MPOConsumptionRow = {
          id: existsIdx >= 0 ? prev[existsIdx].id : `mpo-cons-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          designMaterial: selectedLabel,
          materialName: mat?.materialName || selectedLabel,
          color: mat?.color || "",
          consumptionRate: existsIdx >= 0 ? prev[existsIdx].consumptionRate : 1,
          width: mat?.width ?? "0",
          gsm: mat?.gsm ?? "0",
          partyAvailableStock: existsIdx >= 0 ? prev[existsIdx].partyAvailableStock : 0,
          realStock: mat ? Number(mat.realStock || 0) : 0,
          availableStock: mat ? Number(mat.availableStock || 0) : 0,
        };
        if (existsIdx >= 0) {
          const next = [...prev];
          next[existsIdx] = newRow;
          return next;
        }
        return [...prev, newRow];
      });
    }
  };

  const handleSelectStn = (rowId: string, stnNo: string) => {
    const stn = stns.find((s) => s.stnNo === stnNo);
    setItems((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              stnNo,
              lotNo: stn?.lotNo || row.lotNo,
            }
          : row
      )
    );
  };

  const handleRemoveItem = (row: MPOItemRow) => {
    setItems((prev) => {
      const next = prev.filter((r) => r.id !== row.id);
      const stillUsed = next.some(
        (r) =>
          row.designMaterial &&
          r.designMaterial.toLowerCase() === row.designMaterial.toLowerCase()
      );
      if (row.designMaterial && !stillUsed) {
        setConsumptionDetails((cPrev) =>
          cPrev.filter(
            (c) => c.designMaterial.toLowerCase() !== row.designMaterial.toLowerCase()
          )
        );
      }
      return next;
    });
  };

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
    const opt: MPOPartyOption = {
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

  const updateItem = <K extends keyof MPOItemRow>(
    id: string,
    key: K,
    value: MPOItemRow[K]
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, [key]: value };
        if (key === "requiredQty" || key === "shrinkPercent") {
          updated.orderQty = Number(
            (toNum(updated.requiredQty) * (1 + toNum(updated.shrinkPercent) / 100)).toFixed(
              2
            )
          );
        }
        return updated;
      })
    );
  };

  const totalRequiredQty = useMemo(
    () => items.reduce((s, it) => s + Number(it.requiredQty || 0), 0),
    [items]
  );
  const totalOrderQty = useMemo(
    () => items.reduce((s, it) => s + Number(it.orderQty || 0), 0),
    [items]
  );

  const estimates = useMemo(() => {
    return consumptionDetails.map((c) => {
      const matchedQty = items
        .filter(
          (it) =>
            !c.designMaterial ||
            it.designMaterial.toLowerCase() === c.designMaterial.toLowerCase()
        )
        .reduce((s, it) => s + Number(it.orderQty || 0), 0);
      return {
        ...c,
        requiredQty: Number((matchedQty * Number(c.consumptionRate || 0)).toFixed(2)),
      };
    });
  }, [consumptionDetails, items]);

  const handleSave = async () => {
    if (!partyName.trim()) {
      toast.error("Select a party before saving.");
      setPartyDrawerOpen(true);
      return;
    }
    if (items.length === 0 || totalOrderQty <= 0) {
      toast.error("Add at least one item with Order Qty > 0.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        orderNo,
        orderDate,
        millProcess,
        partyId: selectedPartyId || null,
        partyName,
        partyMobile,
        partyAddress,
        partyGst,
        items,
        consumptionDetails,
        expRequiredDate: expRequiredDate || null,
        remarks,
        preparedBy,
        ...(isEdit ? { orderStatus } : {}),
      };
      if (isEdit) {
        await millProcessOrderService.update(editId, payload);
        toast.success("Mill Process Order updated.");
      } else {
        await millProcessOrderService.create(payload);
        toast.success("Mill Process Order saved.");
      }
      router.push("/dashboard/production/out-side/mill-process/order");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save order.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Order [ Mill Process ]">
      <div className="h-auto min-h-[calc(100dvh-140px)] flex flex-col gap-3 xl:h-[calc(100dvh-140px)] xl:min-h-[520px]">
        {/* Header Card */}
        <div
          className={`${panel} shrink-0 px-4 sm:px-5 py-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Factory className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {isEdit ? "Edit " : ""}Order [ Mill Process ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Mill Process
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/out-side/mill-process/order")
              }
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-[#F4D37C]/30 bg-[#FAF8F3] dark:bg-[#1A160D] text-xs font-semibold text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to List
            </button>
            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-bold text-slate-800 dark:text-[#F4D37C]">
              {orderNo || "MPO/2026-2027/0"}
            </span>
            <div className="w-40">
              <DatePicker
                allowInput
                value={orderDate}
                onChange={(_, str) => setOrderDate(str || todayIso())}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Sub-header Bar: Mill Process dropdown + Select Party */}
        <div
          className={`${panel} shrink-0 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-200">
            <span className="whitespace-nowrap">Mill Process</span>
            <div className="w-40">
              <ThemeSelectDropdown
                value={millProcess}
                onChange={setMillProcess}
                options={MILL_PROCESS_OPTIONS}
                usePortal
                className="w-full"
                buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />
            </div>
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
          <div className="relative overflow-x-clip flex-1 min-h-0 flex flex-col gap-3 sm:flex-none xl:flex-1 xl:min-h-0">
            {/* Design Material order Card */}
            <div className={`${panel} overflow-hidden flex-1 min-h-[300px] flex flex-col sm:flex-none sm:min-h-[300px] xl:flex-1 xl:min-h-0`}>
              <div className="shrink-0 px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Design Material order.
                </h2>
              </div>

              <div className="overflow-auto flex-1 min-h-0">
                <table className="w-full min-w-[1140px] text-sm border-collapse">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs lg:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-2.5 px-2.5 text-left w-10">No.</th>
                      <th className="py-2.5 px-2.5 text-left w-48">Design Material.</th>
                      <th className="py-2.5 px-2.5 text-left w-28">Color.</th>
                      <th className="py-2.5 px-2.5 text-left w-32">STN No.</th>
                      <th className="py-2.5 px-2.5 text-left w-28">Lot No.</th>
                      <th className="py-2.5 px-2.5 text-right w-24">Real Stock.</th>
                      <th className="py-2.5 px-2.5 text-right w-28">Available Stock.</th>
                      <th className="py-2.5 px-2.5 text-right w-28">Required Qty.</th>
                      <th className="py-2.5 px-2.5 text-right w-24">Shrink %.</th>
                      <th className="py-2.5 px-2.5 text-right w-28">Order Qty.</th>
                      <th className="py-2.5 px-2.5 text-left w-20">Unit.</th>
                      <th className="py-2.5 px-2 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="py-6 text-center">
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
                          <td className="py-2 px-2.5 text-slate-500">{idx + 1}</td>
                          <td className="py-2 px-2">
                            <ThemeSelectDropdown
                              value={row.designMaterial}
                              onChange={(val) => handleSelectMaterial(row.id, val)}
                              options={materialOptions}
                              placeholder="Select..."
                              searchable
                              searchPlaceholder="Search select..."
                              usePortal
                              className="w-full"
                              buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.color}
                              onChange={(e) => updateItem(row.id, "color", e.target.value)}
                              placeholder="Color"
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <ThemeSelectDropdown
                              value={row.stnNo}
                              onChange={(val) => handleSelectStn(row.id, val)}
                              options={stnOptions}
                              placeholder="Select..."
                              searchable
                              searchPlaceholder="Search STN..."
                              usePortal
                              className="w-full"
                              buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.lotNo}
                              onChange={(e) => updateItem(row.id, "lotNo", e.target.value)}
                              placeholder="-"
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2.5 text-right font-bold tabular-nums">
                            {fmtQty(row.realStock)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-bold tabular-nums">
                            {fmtQty(row.availableStock)}
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.requiredQty ?? 0}
                              onFocus={(e) => {
                                if (e.currentTarget.value === "0") {
                                  e.currentTarget.select();
                                }
                              }}
                              onChange={(e) => {
                                const raw = e.target.value.replace(/^0+(?=\d)/, "");
                                updateItem(row.id, "requiredQty", toNum(raw));
                              }}
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.shrinkPercent ?? 0}
                              onFocus={(e) => {
                                if (e.currentTarget.value === "0") {
                                  e.currentTarget.select();
                                }
                              }}
                              onChange={(e) => {
                                const raw = e.target.value.replace(/^0+(?=\d)/, "");
                                updateItem(row.id, "shrinkPercent", toNum(raw));
                              }}
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.orderQty ?? 0}
                              onFocus={(e) => {
                                if (e.currentTarget.value === "0") {
                                  e.currentTarget.select();
                                }
                              }}
                              onChange={(e) => {
                                const raw = e.target.value.replace(/^0+(?=\d)/, "");
                                updateItem(row.id, "orderQty", toNum(raw));
                              }}
                              className={`${cellInput} text-right font-bold`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.unit}
                              disabled
                              readOnly
                              placeholder="-"
                              className={`${cellInput} cursor-not-allowed opacity-70 bg-[#F5F2EB] text-slate-500 dark:bg-[#0B0F1A] dark:text-slate-400`}
                            />
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(row)}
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

              <div className="px-4 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={isEdit}
                  onClick={() => setItems((prev) => [...prev, makeEmptyItem()])}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-[#F4D37C]/50 bg-[#F4D37C]/15 text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] text-xs font-semibold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-[#F4D37C]/15"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>

                <div className="flex flex-wrap items-center gap-5 text-xs">
                  <div>
                    <span className="text-slate-500 mr-1.5">Total Required Quantity:</span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {fmtQty(totalRequiredQty)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 mr-1.5">Total Order Quantity:</span>
                    <span className="font-bold text-slate-900 dark:text-[#F4D37C] tabular-nums">
                      {fmtQty(totalOrderQty)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom 2-Column Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 h-auto shrink-0 xl:h-[220px]">
              {/* Material Consumption Detail */}
              <div className={`${panel} overflow-hidden flex flex-col min-h-[220px]`}>
                <div className="shrink-0 px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Material Consumption Detail.
                  </h2>
                </div>
                <div className="overflow-auto flex-1 min-h-0">
                  <table className="w-full min-w-[540px] text-sm border-collapse">
                    <thead className="sticky top-0 z-10">
                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs lg:text-sm font-bold uppercase text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                        <th className="py-2.5 px-2.5 text-left w-10">No.</th>
                        <th className="py-2.5 px-2.5 text-left">Design Material.</th>
                        <th className="py-2.5 px-2.5 text-left">Material Name.</th>
                        <th className="py-2.5 px-2.5 text-left">Color.</th>
                        <th className="py-2.5 px-2.5 text-right">Consumption Rate.</th>
                        <th className="py-2.5 px-2.5 text-left">Width.</th>
                        <th className="py-2.5 px-2.5 text-left">GSM.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                      {consumptionDetails.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center">
                            <div className="flex flex-col items-center gap-2 text-slate-500">
                              <div className="w-10 h-10 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                                <ClipboardList className="w-4 h-4" />
                              </div>
                              <span className="text-xs font-medium">No data available</span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        consumptionDetails.map((c, idx) => (
                          <tr key={c.id}>
                            <td className="py-2 px-2.5 text-slate-500">{idx + 1}</td>
                            <td className="py-2 px-2.5 font-medium">{c.designMaterial}</td>
                            <td className="py-2 px-2.5">{c.materialName}</td>
                            <td className="py-2 px-2.5">{c.color}</td>
                            <td className="py-2 px-2.5 text-right">
                              <div className="flex flex-col items-end leading-tight">
                                <span className="font-semibold tabular-nums">
                                  {c.consumptionRate}
                                </span>
                                <span className="text-[9px] font-medium uppercase text-slate-400">
                                  KG
                                </span>
                              </div>
                            </td>
                            <td className="py-2 px-2.5 tabular-nums">{c.width || 0}</td>
                            <td className="py-2 px-2.5 tabular-nums">{c.gsm || 0}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Required Material Estimate */}
              <div className={`${panel} overflow-hidden flex flex-col min-h-[220px]`}>
                <div className="shrink-0 px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Required Material Estimate.
                  </h2>
                </div>
                <div className="overflow-auto flex-1 min-h-0">
                  <table className="w-full min-w-[520px] text-sm border-collapse">
                    <thead className="sticky top-0 z-10">
                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs lg:text-sm font-bold uppercase text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                        <th className="py-2.5 px-2.5 text-left w-10">No.</th>
                        <th className="py-2.5 px-2.5 text-left">Material Name.</th>
                        <th className="py-2.5 px-2.5 text-right">Required Qty.</th>
                        <th className="py-2.5 px-2.5 text-right">Party Available Stock.</th>
                        <th className="py-2.5 px-2.5 text-right">Real Stock.</th>
                        <th className="py-2.5 px-2.5 text-right">Available Stock.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                      {estimates.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center">
                            <div className="flex flex-col items-center gap-2 text-slate-500">
                              <div className="w-10 h-10 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                                <ClipboardList className="w-4 h-4" />
                              </div>
                              <span className="text-xs font-medium">
                                Order Record Not Found
                              </span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        estimates.map((e, idx) => (
                          <tr key={e.id}>
                            <td className="py-2 px-2.5 text-slate-500">{idx + 1}</td>
                            <td className="py-2 px-2.5 font-semibold">{e.materialName}</td>
                            <td className="py-2 px-2.5 text-right font-bold text-[#B88728] dark:text-[#E8C16D]">
                              {fmtQty(e.requiredQty)}
                            </td>
                            <td className="py-2 px-2.5 text-right">{fmtQty(e.partyAvailableStock)}</td>
                            <td className="py-2 px-2.5 text-right">{fmtQty(e.realStock)}</td>
                            <td className="py-2 px-2.5 text-right">{fmtQty(e.availableStock)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Footer Bar */}
            <div
              className={`${panel} shrink-0 px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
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

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Prepared By.
                  <input
                    type="text"
                    value={preparedBy}
                    onChange={(e) => setPreparedBy(e.target.value)}
                    className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span className="whitespace-nowrap">Exp. Required Date.</span>
                  <div className="w-40">
                    <DatePicker
                      allowInput
                      value={expRequiredDate}
                      onChange={(_, str) => setExpRequiredDate(str || todayIso())}
                      placeholder="YYYY-MM-DD"
                      dateFormat="yyyy-MM-dd"
                      className="w-full"
                    />
                  </div>
                </div>

                {isEdit && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span className="whitespace-nowrap">Order Status</span>
                    <div className="w-32">
                      <ThemeSelectDropdown
                        value={orderStatus}
                        onChange={setOrderStatus}
                        options={[
                          { value: "Pending", label: "Pending" },
                          { value: "Open", label: "Open" },
                          { value: "Complete", label: "Complete" },
                        ]}
                        usePortal
                        className="w-full"
                        buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                      />
                    </div>
                  </div>
                )}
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
              </div>
            </aside>
          </div>
        )}
      </div>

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
