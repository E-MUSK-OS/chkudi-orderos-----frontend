"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  Eye,
  Layers,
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
import {
  preJobWorkOrderService,
  type PreJobWorkConsumptionRow,
  type PreJobWorkEstimateRow,
  type PreJobWorkMaterialOption,
  type PreJobWorkOrderItem,
  type PreJobWorkPartyOption,
} from "./services/preJobWorkOrder.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const cellInput =
  "h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";
const cellDisabled =
  "h-8 w-full rounded-lg border border-[#E7E0D2] bg-slate-100 px-2 text-xs font-medium text-slate-700 outline-none cursor-not-allowed dark:border-white/[0.08] dark:bg-[#141B2D] dark:text-slate-200";

const PROCESS_OPTIONS = [
  { value: "Digital", label: "Digital" },
  { value: "Re-Digital", label: "Re-Digital" },
  { value: "Embroidery", label: "Embroidery" },
  { value: "Re-Embroidery", label: "Re-Embroidery" },
];

const STATUS_OPTIONS = [
  { value: "Pending", label: "Pending" },
  { value: "Partial", label: "Partial" },
  { value: "Complete", label: "Complete" },
  { value: "Open", label: "Open" },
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

function sanitizeNumInput(raw: string): number {
  const cleaned = raw.replace(/^0+(?=\d)/, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export default function CreatePreJobWorkOrderView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [orderNo, setOrderNo] = useState("PJWO/2026-2027/1");
  const [orderDate, setOrderDate] = useState(todayYmd());
  const [expRequiredDate, setExpRequiredDate] = useState(todayYmd());
  const [processName, setProcessName] = useState("");
  const [preparedBy, setPreparedBy] = useState("TOPLOT CK");
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState("Pending");

  const [parties, setParties] = useState<PreJobWorkPartyOption[]>([]);
  const [materials, setMaterials] = useState<PreJobWorkMaterialOption[]>([]);

  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGst, setPartyGst] = useState("");
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);

  const [items, setItems] = useState<PreJobWorkOrderItem[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await preJobWorkOrderService.getAll();
        if (!active) return;
        setParties(data.parties || []);
        setMaterials(data.materials || []);
        if (data.preparedBy) setPreparedBy(data.preparedBy);

        if (editId) {
          const found = (data.orders || []).find((o) => o.id === editId);
          if (!found) {
            toast.error("Pre Job Work Order not found");
            router.push("/dashboard/production/out-side/pre-job-work/order");
            return;
          }
          setOrderNo(found.orderNo);
          setOrderDate(found.orderDate || todayYmd());
          setExpRequiredDate(found.expRequiredDate || todayYmd());
          setProcessName(found.processName || "");
          setPreparedBy(found.preparedBy || data.preparedBy || "TOPLOT CK");
          setRemarks(found.remarks || "");
          setStatus(found.status || "Pending");
          setPartyId(found.partyId || "");
          setPartyName(found.partyName || "");
          setPartyMobile(found.partyMobile || "");
          setPartyAddress(found.partyAddress || "");
          setPartyGst(found.partyGst || "");
          setItems(Array.isArray(found.items) ? found.items : []);
        } else {
          setOrderNo(data.nextOrderNo || "PJWO/2026-2027/1");
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load form data"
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

  const materialOptions = useMemo(
    () =>
      materials.map((m) => ({
        value: m.sku,
        label: m.sku,
      })),
    [materials]
  );

  const partyOptions = useMemo(
    () =>
      parties.map((p) => ({
        value: p.id,
        label: p.partyName,
      })),
    [parties]
  );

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

  const handleAddRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: makeRowId(),
        designMaterial: "",
        color: "",
        lotNo: "-",
        realStock: 0,
        availableStock: 0,
        requiredQty: 0,
        lessPercent: 0,
        orderQty: 0,
        unit: "",
      },
    ]);
  };

  const handleDeleteRow = (rowId: string) => {
    setItems((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleSelectMaterial = (rowId: string, sku: string) => {
    const mat = materials.find((m) => m.sku === sku);
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        if (!mat) {
          return { ...row, designMaterial: sku };
        }
        return {
          ...row,
          designMaterial: mat.sku,
          color: mat.color || "",
          lotNo: mat.lotNo || "-",
          realStock: Number(mat.realStock || 0),
          availableStock: Number(mat.availableStock || 0),
          unit: mat.unit || "KG",
        };
      })
    );
  };

  const handleNumericChange = (
    rowId: string,
    field: "requiredQty" | "lessPercent" | "orderQty",
    raw: string
  ) => {
    const num = sanitizeNumInput(raw);
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const next = { ...row, [field]: num };
        if (field === "requiredQty" || field === "lessPercent") {
          const req = field === "requiredQty" ? num : row.requiredQty;
          const less = field === "lessPercent" ? num : row.lessPercent;
          next.orderQty = Number(Math.max(0, req * (1 - less / 100)).toFixed(2));
        }
        return next;
      })
    );
  };

  const consumptions = useMemo<PreJobWorkConsumptionRow[]>(() => {
    const rows: PreJobWorkConsumptionRow[] = [];
    for (const item of items) {
      if (!item.designMaterial) continue;
      const mat = materials.find((m) => m.sku === item.designMaterial);
      if (!mat) continue;
      if (mat.consumptions && mat.consumptions.length > 0) {
        mat.consumptions.forEach((c, idx) => {
          rows.push({
            id: `${item.id}-c-${idx}`,
            designMaterial: item.designMaterial,
            materialName: c.materialName || mat.name,
            color: c.color || item.color || "-",
            consumptionRate: Number(c.consumptionRate || 0),
            consumptionUnit: c.consumptionUnit || item.unit || "KG",
            width: c.width || mat.width || "-",
            gsm: c.gsm || mat.gsm || "-",
          });
        });
      } else {
        rows.push({
          id: `${item.id}-c-0`,
          designMaterial: item.designMaterial,
          materialName: mat.name || item.designMaterial,
          color: item.color || "-",
          consumptionRate: 1,
          consumptionUnit: item.unit || mat.unit || "KG",
          width: mat.width || "-",
          gsm: mat.gsm || "-",
        });
      }
    }
    return rows;
  }, [items, materials]);

  const estimates = useMemo<PreJobWorkEstimateRow[]>(() => {
    const map = new Map<string, PreJobWorkEstimateRow>();
    for (const item of items) {
      if (!item.designMaterial) continue;
      const mat = materials.find((m) => m.sku === item.designMaterial);
      if (!mat) continue;
      const sources =
        mat.consumptions && mat.consumptions.length > 0
          ? mat.consumptions
          : [
              {
                materialName: mat.name || item.designMaterial,
                consumptionRate: 1,
                realStock: mat.realStock,
                availableStock: mat.availableStock,
              },
            ];

      for (const s of sources) {
        const key = s.materialName || item.designMaterial;
        const req = Number(item.orderQty || 0) * Number(s.consumptionRate || 1);
        if (req <= 0) continue;
        const existing = map.get(key);
        if (existing) {
          existing.requiredQty = Number((existing.requiredQty + req).toFixed(2));
        } else {
          map.set(key, {
            id: `est-${key}`,
            materialName: key,
            requiredQty: Number(req.toFixed(2)),
            partyAvailableStock: 0,
            realStock: Number(s.realStock || 0),
            availableStock: Number(s.availableStock || 0),
          });
        }
      }
    }
    return Array.from(map.values());
  }, [items, materials]);

  const totalRequiredQty = useMemo(
    () => items.reduce((sum, r) => sum + Number(r.requiredQty || 0), 0),
    [items]
  );

  const totalOrderQty = useMemo(
    () => items.reduce((sum, r) => sum + Number(r.orderQty || 0), 0),
    [items]
  );

  const handleSubmit = async () => {
    if (!partyName.trim()) {
      toast.error("Please select a party.");
      setPartyDrawerOpen(true);
      return;
    }
    const validItems = items.filter((r) => r.designMaterial.trim());
    if (validItems.length === 0) {
      toast.error("Please add at least one Design Material row.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        orderNo,
        orderDate,
        expRequiredDate,
        processName: processName || "Pre Job Work",
        partyId,
        partyName,
        partyMobile,
        partyAddress,
        partyGst,
        preparedBy,
        remarks,
        status,
        items: validItems,
        consumptions,
        estimates,
      };
      if (isEdit) {
        await preJobWorkOrderService.update(editId, payload);
        toast.success(`Updated ${orderNo}`);
      } else {
        await preJobWorkOrderService.create(payload);
        toast.success(`Created ${orderNo}`);
      }
      router.push("/dashboard/production/out-side/pre-job-work/order");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save Pre Job Work Order"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Order [ Pre Job Work ]">
      <div className="flex h-[calc(100dvh-140px)] min-h-0 flex-col gap-3 overflow-hidden">
        {/* Top Header */}
        <div className={`${panel} shrink-0 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#111827] dark:text-white leading-tight">
                {isEdit ? "Edit " : ""}Order [ Pre Job Work ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Pre Job Work
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/out-side/pre-job-work/order")
              }
              className="inline-flex items-center gap-1.5 h-9 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] px-4 text-xs font-bold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to List</span>
            </button>
            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] text-xs font-bold">
              {orderNo}
            </span>
            <div className="w-44">
              <DatePicker
                value={orderDate}
                onChange={(_, str) => setOrderDate(str || "")}
                placeholder="Order Date"
              />
            </div>
          </div>
        </div>

        {/* Sub-header */}
        <div className={`${panel} shrink-0 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-200">
            <span className="whitespace-nowrap">Job Work Process</span>
            <div className="w-44">
              <ThemeSelectDropdown
                value={processName}
                onChange={setProcessName}
                options={PROCESS_OPTIONS}
                placeholder="Select..."
                usePortal
                className="w-full"
                buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPartyDrawerOpen((o) => !o)}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{partyName ? partyName : "Select Party"}</span>
          </button>
        </div>

        {/* Main Workspace + Footer wrapped together so inline Party Details drawer spans full height */}
        <div className="relative min-h-0 overflow-x-clip flex-1 flex flex-col gap-3">
          {/* Design Material order. */}
          <div className={`${panel} min-h-0 p-3 sm:p-4 flex flex-col gap-3 flex-1`}>
            <div className="flex items-center justify-between">
              <h2 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                Design Material order.
              </h2>
            </div>

            <div
              className={`rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto ${loading || items.length === 0 ? "overflow-y-hidden" : "overflow-y-auto"} flex-1 min-h-0`}
            >
              <table className="w-full min-w-[1050px] text-sm border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs lg:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="px-2.5 py-2.5 text-center w-12">
                      No.
                    </th>
                    <th className="px-2.5 py-2.5 text-left w-64">
                      Design Material.
                    </th>
                    <th className="px-2.5 py-2.5 text-left w-44 min-w-[160px]">
                      Color.
                    </th>
                    <th className="px-2.5 py-2.5 text-left w-28">
                      Lot No.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-28">
                      Real Stock.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-28">
                      Available Stock.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-28">
                      Required Qty.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-24">
                      Less %.
                    </th>
                    <th className="px-2.5 py-2.5 text-right w-28">
                      Order Qty.
                    </th>
                    <th className="px-2.5 py-2.5 text-left w-24">
                      Unit.
                    </th>
                    <th className="px-2.5 py-2.5 text-center w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={11}
                        className="px-4 py-12 text-center text-[#6B7280] dark:text-[#9CA3AF]"
                      >
                        Loading...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-6 text-center">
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
                        <td className="px-2.5 py-2 text-center font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                          {idx + 1}
                        </td>
                        <td className="px-2.5 py-2 w-64">
                          <ThemeSelectDropdown
                            value={row.designMaterial}
                            onChange={(val) =>
                              handleSelectMaterial(row.id, val)
                            }
                            options={materialOptions}
                            placeholder="Select..."
                            searchable
                            searchPlaceholder="Search select..."
                            usePortal
                            className="w-full"
                            buttonClassName="h-8 sm:h-8 w-full justify-between rounded-lg border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs px-2.5"
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="text"
                            value={row.color}
                            readOnly
                            disabled
                            placeholder="Color"
                            className={cellDisabled}
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="text"
                            value={row.lotNo}
                            readOnly
                            disabled
                            className={cellDisabled}
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="text"
                            value={row.realStock}
                            readOnly
                            disabled
                            className={`${cellDisabled} text-right`}
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="text"
                            value={row.availableStock}
                            readOnly
                            disabled
                            className={`${cellDisabled} text-right`}
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={row.requiredQty}
                            onFocus={(e) => {
                              if (e.target.value === "0") e.target.select();
                            }}
                            onChange={(e) =>
                              handleNumericChange(
                                row.id,
                                "requiredQty",
                                e.target.value
                              )
                            }
                            className={`${cellInput} text-right`}
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            value={row.lessPercent}
                            onFocus={(e) => {
                              if (e.target.value === "0") e.target.select();
                            }}
                            onChange={(e) =>
                              handleNumericChange(
                                row.id,
                                "lessPercent",
                                e.target.value
                              )
                            }
                            className={`${cellInput} text-right`}
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={row.orderQty}
                            onFocus={(e) => {
                              if (e.target.value === "0") e.target.select();
                            }}
                            onChange={(e) =>
                              handleNumericChange(
                                row.id,
                                "orderQty",
                                e.target.value
                              )
                            }
                            className={`${cellInput} text-right font-semibold`}
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="text"
                            value={row.unit}
                            readOnly
                            disabled
                            className={cellDisabled}
                          />
                        </td>
                        <td className="px-2.5 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(row.id)}
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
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

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={isEdit}
                onClick={handleAddRow}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8C16D]/45 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] px-3.5 py-1.5 text-xs font-semibold shadow-sm hover:bg-[#F4D37C]/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>

              <div className="flex flex-wrap items-center gap-5 text-xs font-bold text-[#111827] dark:text-white">
                <span>
                  Total Required Quantity:{" "}
                  <span className="text-[#B88728] dark:text-[#E8C16D]">
                    {totalRequiredQty.toFixed(2)}
                  </span>
                </span>
                <span>
                  Total Quantity:{" "}
                  <span className="text-[#B88728] dark:text-[#E8C16D]">
                    {totalOrderQty.toFixed(2)}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Bottom 2-column grid */}
          <div className="grid h-[min(28vh,240px)] min-h-0 shrink-0 grid-cols-1 gap-3 lg:grid-cols-2">
            {/* Material Consumption Detail. */}
            <div className={`${panel} flex min-h-0 min-w-0 flex-col p-3 sm:p-4 space-y-2.5`}>
              <h2 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                Material Consumption Detail.
              </h2>
              <div className="min-h-0 flex-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-xs lg:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                      <th className="px-2.5 py-2 text-center font-semibold w-10">
                        No.
                      </th>
                      <th className="px-2.5 py-2 text-left font-semibold">
                        Design Material.
                      </th>
                      <th className="px-2.5 py-2 text-left font-semibold">
                        Material Name.
                      </th>
                      <th className="px-2.5 py-2 text-left font-semibold">
                        Color.
                      </th>
                      <th className="px-2.5 py-2 text-right font-semibold">
                        Consumption Rate.
                      </th>
                      <th className="px-2.5 py-2 text-right font-semibold">
                        Width.
                      </th>
                      <th className="px-2.5 py-2 text-right font-semibold">
                        GSM.
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                    {consumptions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center">
                          <div className="flex flex-col items-center justify-center gap-1.5 text-[#6B7280] dark:text-[#9CA3AF]">
                            <ClipboardList className="w-7 h-7 text-[#B88728]/70 dark:text-[#E8C16D]/70" />
                            <span>No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      consumptions.map((c, idx) => (
                        <tr key={c.id}>
                          <td className="px-2.5 py-2 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                            {idx + 1}
                          </td>
                          <td className="px-2.5 py-2 font-medium text-[#111827] dark:text-white">
                            {c.designMaterial}
                          </td>
                          <td className="px-2.5 py-2 text-[#374151] dark:text-[#D1D5DB]">
                            {c.materialName}
                          </td>
                          <td className="px-2.5 py-2 text-[#374151] dark:text-[#D1D5DB]">
                            {c.color || "-"}
                          </td>
                          <td className="px-2.5 py-2 text-right">
                            <div className="font-semibold text-[#111827] dark:text-white">
                              {c.consumptionRate}
                            </div>
                            <div className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                              {c.consumptionUnit}
                            </div>
                          </td>
                          <td className="px-2.5 py-2 text-right text-[#374151] dark:text-[#D1D5DB]">
                            {c.width || "-"}
                          </td>
                          <td className="px-2.5 py-2 text-right text-[#374151] dark:text-[#D1D5DB]">
                            {c.gsm || "-"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Required Material Estimate. */}
            <div className={`${panel} flex min-h-0 min-w-0 flex-col p-3 sm:p-4 space-y-2.5`}>
              <h2 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                Required Material Estimate.
              </h2>
              <div className="min-h-0 flex-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-xs lg:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                      <th className="px-2.5 py-2 text-center font-semibold w-10">
                        No.
                      </th>
                      <th className="px-2.5 py-2 text-left font-semibold">
                        Material Name.
                      </th>
                      <th className="px-2.5 py-2 text-right font-semibold">
                        Required Qty.
                      </th>
                      <th className="px-2.5 py-2 text-right font-semibold">
                        Party Available Stock.
                      </th>
                      <th className="px-2.5 py-2 text-right font-semibold">
                        Real Stock.
                      </th>
                      <th className="px-2.5 py-2 text-right font-semibold">
                        Available Stock.
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                    {estimates.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center">
                          <div className="flex flex-col items-center justify-center gap-1.5 text-[#6B7280] dark:text-[#9CA3AF]">
                            <ClipboardList className="w-7 h-7 text-[#B88728]/70 dark:text-[#E8C16D]/70" />
                            <span>Order Record Not Found</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      estimates.map((e, idx) => (
                        <tr key={e.id}>
                          <td className="px-2.5 py-2 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                            {idx + 1}
                          </td>
                          <td className="px-2.5 py-2 font-medium text-[#111827] dark:text-white">
                            {e.materialName}
                          </td>
                          <td className="px-2.5 py-2 text-right font-semibold text-[#111827] dark:text-white">
                            {e.requiredQty.toFixed(2)}
                          </td>
                          <td className="px-2.5 py-2 text-right text-[#374151] dark:text-[#D1D5DB]">
                            {e.partyAvailableStock.toFixed(2)}
                          </td>
                          <td className="px-2.5 py-2 text-right text-[#374151] dark:text-[#D1D5DB]">
                            {e.realStock.toFixed(2)}
                          </td>
                          <td className="px-2.5 py-2 text-right text-[#374151] dark:text-[#D1D5DB]">
                            {e.availableStock.toFixed(2)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Footer Bar */}
          <div className={`${panel} shrink-0 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3`}>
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
                  Prepared By.
                </span>
                <input
                  type="text"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  className="h-9 w-36 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF7F0] dark:bg-[#0B111E] px-3 text-xs font-semibold text-[#111827] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#D1D5DB]">
                  Exp. Required Date.
                </span>
                <div className="w-44">
                  <DatePicker
                    value={expRequiredDate}
                    onChange={(_, str) => setExpRequiredDate(str || "")}
                    placeholder="Exp. Date"
                  />
                </div>
              </div>

              {isEdit && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#D1D5DB]">
                    Order Status.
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
              <span>{saving ? "Saving..." : isEdit ? "Update" : "Create"}</span>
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
                      <span className="text-[10px] text-slate-400">Address</span>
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
          setPartyGst(createdParty.gstin || "");
          setLedgerOpen(false);
          setPartyDrawerOpen(false);
        }}
      />
    </DashboardLayout>
  );
}
