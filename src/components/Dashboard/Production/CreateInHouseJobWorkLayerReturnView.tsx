"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Layers,
  ListChecks,
  Pencil,
  Plus,
  Printer,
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
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import { Party } from "@/components/Dashboard/OfflineSales/SalesChallan/types/challan.types";
import {
  inHouseJobWorkLayerReturnService,
  type IHJWLRayerRow,
  type IHJWLMaterialRow,
  type IHJWLTakaEntry,
  type IHJWLRPartyOption,
  type IHJWLRPendingOrder,
  type IHJWLRUserOption,
} from "./services/inHouseJobWorkLayerReturn.service";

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

function makeEmptyLayerRow(defaultMaterial = ""): IHJWLRayerRow {
  return {
    id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    batchNo: "1",
    materialName: defaultMaterial,
    unit: "MTR",
    takaNo: "",
    widthInch: 0,
    lengthMtr: 0,
    weightKg: 0,
    pcsPerLayer: 0,
    layerCount: 0,
    totalPcs: 0,
    usedQty: 0,
    shortQty: 0,
    balanceQty: 0,
    isPastBatch: false,
  };
}

export default function CreateInHouseJobWorkLayerReturnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [returnNo, setReturnNo] = useState("");
  const [returnDate, setReturnDate] = useState(todayIso());
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderNo, setOrderNo] = useState("");
  const [designSku, setDesignSku] = useState("");

  const [parties, setParties] = useState<IHJWLRPartyOption[]>([]);
  const [orders, setOrders] = useState<IHJWLRPendingOrder[]>([]);
  const [users, setUsers] = useState<IHJWLRUserOption[]>([]);

  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");

  const [layers, setLayers] = useState<IHJWLRayerRow[]>([]);
  const [materials, setMaterials] = useState<IHJWLMaterialRow[]>([]);
  const [editPastBatchMode, setEditPastBatchMode] = useState(isEdit);
  const [editingPastRows, setEditingPastRows] = useState(false);

  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");

  // Drawer & modals
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null);
  const [takaDrafts, setTakaDrafts] = useState<IHJWLTakaEntry[]>([]);
  const [selectedTakaIds, setSelectedTakaIds] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await inHouseJobWorkLayerReturnService.getAll();
      setParties(data.parties || []);
      setOrders(data.orders || []);
      setUsers(data.users || []);

      if (editId) {
        const existing = (data.records || []).find((r) => r.id === editId);
        if (!existing) {
          toast.error("Layer & Material Return record not found.");
          router.push("/dashboard/production/in-house/job-work/layer-return");
          return;
        }
        setReturnNo(existing.returnNo);
        setReturnDate(
          existing.returnDate
            ? new Date(existing.returnDate).toISOString().slice(0, 10)
            : todayIso()
        );
        setOrderId(existing.orderId || null);
        setOrderNo(existing.orderNo || "");
        setDesignSku(existing.designSku || "");
        setSelectedPartyId(existing.partyId || "");
        setPartyName(existing.partyName || "");
        setPartyMobile(existing.partyMobile || "");
        setPartyAddress(existing.partyAddress || "");
        setLayers(Array.isArray(existing.layers) ? existing.layers : []);
        setMaterials(Array.isArray(existing.materials) ? existing.materials : []);
        setRemarks(existing.remarks || "");
        setPreparedBy(existing.preparedBy || data.preparedBy || "");
        setCheckedBy(existing.checkedBy || "");
      } else {
        setReturnNo(data.nextReturnNo || "IHJWLR/2026-2027/1");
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
    () =>
      parties.map((p) => ({
        value: p.id,
        label: p.partyName,
      })),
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
    setMaterials([]);
  };

  const handlePartyCreated = (p: Party) => {
    const opt: IHJWLRPartyOption = {
      id: p.id || `party-${Date.now()}`,
      partyName: p.partyName || "",
      mobile: p.phone || "",
      address: [p.addressLine1, p.addressLine2, p.city, p.state]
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
      if (selectedPartyId && o.partyId && o.partyId !== selectedPartyId) {
        return false;
      }
      if (!selectedPartyId && partyName && o.partyName !== partyName) {
        return false;
      }
      if (q) {
        const hay = `${o.orderNo} ${o.processName} ${o.partyName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, selectedPartyId, partyName, orderSearch]);

  const handleSelectOrder = (order: IHJWLRPendingOrder) => {
    setOrderId(order.id);
    setOrderNo(order.orderNo);
    const skus = (order.items || [])
      .map((it) => it.designSku)
      .filter(Boolean)
      .join(", ");
    setDesignSku(skus);

    if (order.partyId && !selectedPartyId) {
      setSelectedPartyId(order.partyId);
      setPartyName(order.partyName || "");
    }

    const totalOrderQty = Number(order.orderQty || 0);
    const mappedMaterials: IHJWLMaterialRow[] = (order.consumptionDetails || []).map(
      (c, idx) => {
        const stdRate = Number(c.consumptionRate || 0);
        const issuedQty = Number((totalOrderQty * stdRate).toFixed(2));
        return {
          id: c.id || `mat-${idx}-${Date.now()}`,
          materialName: c.materialName || c.designMaterial || `Material ${idx + 1}`,
          unit: "MTR",
          issuedQty,
          usedQty: 0,
          shortQty: 0,
          returnQty: 0,
          stdConsumptionPerPcs: stdRate,
          actualConsumptionPerPcs: 0,
          balanceQty: issuedQty,
          remarks: "",
        };
      }
    );
    setMaterials(mappedMaterials);
    setPartyDrawerOpen(false);
    toast.success(`Selected order ${order.orderNo}`);
  };

  // Sync layer usage into materials summary whenever layers change
  const recomputeMaterialUsage = useCallback(
    (nextLayers: IHJWLRayerRow[], currentMaterials: IHJWLMaterialRow[]) => {
      const totalPcsAll = nextLayers.reduce((s, l) => s + Number(l.totalPcs || 0), 0);
      return currentMaterials.map((m) => {
        const matched = nextLayers.filter(
          (l) =>
            l.materialName.trim().toLowerCase() ===
            m.materialName.trim().toLowerCase()
        );
        const layerUsed = matched.reduce((s, l) => s + Number(l.usedQty || 0), 0);
        const layerShort = matched.reduce((s, l) => s + Number(l.shortQty || 0), 0);
        const usedQty = matched.length > 0 ? Number(layerUsed.toFixed(2)) : m.usedQty;
        const shortQty = matched.length > 0 ? Number(layerShort.toFixed(2)) : m.shortQty;
        const balanceQty = Number(
          Math.max(0, m.issuedQty - usedQty - shortQty - m.returnQty).toFixed(2)
        );
        const actualConsumptionPerPcs =
          totalPcsAll > 0 ? Number((usedQty / totalPcsAll).toFixed(3)) : 0;
        return {
          ...m,
          usedQty,
          shortQty,
          balanceQty,
          actualConsumptionPerPcs,
        };
      });
    },
    []
  );

  const updateLayerField = <K extends keyof IHJWLRayerRow>(
    id: string,
    key: K,
    value: IHJWLRayerRow[K]
  ) => {
    setLayers((prev) => {
      const next = prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, [key]: value };
        const pcsPerLayer = toNum(updated.pcsPerLayer);
        const layerCount = toNum(updated.layerCount);
        const lengthMtr = toNum(updated.lengthMtr);
        const usedQty = toNum(updated.usedQty);
        const shortQty = toNum(updated.shortQty);
        updated.totalPcs = Number((pcsPerLayer * layerCount).toFixed(2));
        updated.balanceQty = Number(
          Math.max(0, lengthMtr - usedQty - shortQty).toFixed(2)
        );
        return updated;
      });
      setMaterials((mats) => recomputeMaterialUsage(next, mats));
      return next;
    });
  };

  const handleAddLayer = () => {
    const defaultMat = materials[0]?.materialName || "";
    const row = makeEmptyLayerRow(defaultMat);
    row.isPastBatch = editPastBatchMode;
    setLayers((prev) => [...prev, row]);
  };

  const handleRemoveLayer = (id: string) => {
    setLayers((prev) => {
      const next = prev.filter((r) => r.id !== id);
      setMaterials((mats) => recomputeMaterialUsage(next, mats));
      return next;
    });
  };

  const makeEmptyTaka = (): IHJWLTakaEntry => ({
    id: `taka-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    takaNo: "",
    issuedTaka: "",
    qty: 0,
    returnType: "Inventory",
    basket: "",
    rackAddress: "",
    autoQc: false,
  });

  const openMaterialReturnModal = (m: IHJWLMaterialRow) => {
    setEditingMaterialId(m.id);
    setTakaDrafts(
      Array.isArray(m.takaEntries) ? m.takaEntries.map((t) => ({ ...t })) : []
    );
    setSelectedTakaIds([]);
  };

  const handleAddTaka = () => {
    setTakaDrafts((prev) => [...prev, makeEmptyTaka()]);
  };

  const handleUpdateTaka = <K extends keyof IHJWLTakaEntry>(
    id: string,
    key: K,
    value: IHJWLTakaEntry[K]
  ) => {
    setTakaDrafts((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [key]: value } : row))
    );
  };

  const handleRemoveTaka = (id: string) => {
    setTakaDrafts((prev) => prev.filter((row) => row.id !== id));
    setSelectedTakaIds((prev) => prev.filter((tid) => tid !== id));
  };

  const issuedTakaOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const l of layers) {
      String(l.takaNo || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((s) => unique.add(s));
    }
    return Array.from(unique).map((v) => ({ value: v, label: v }));
  }, [layers]);

  const editingMaterial = useMemo(
    () => materials.find((m) => m.id === editingMaterialId) || null,
    [materials, editingMaterialId]
  );

  const handlePrintTaka = (remnantOnly: boolean) => {
    const target = takaDrafts.filter((t) => {
      if (remnantOnly && t.returnType !== "Remnant") return false;
      if (selectedTakaIds.length > 0 && !selectedTakaIds.includes(t.id)) return false;
      return true;
    });
    if (target.length === 0) {
      toast.info(remnantOnly ? "No remnant taka entries to print." : "No taka entries to print.");
      return;
    }
    const win = window.open("", "_blank", "width=800,height=600");
    if (!win) return;
    const rowsHtml = target
      .map(
        (t, i) => `<tr>
          <td>${i + 1}</td>
          <td>${t.takaNo || "-"}</td>
          <td>${t.issuedTaka || "-"}</td>
          <td style="text-align:right">${t.qty}</td>
          <td>${t.returnType}</td>
          <td>${t.basket || "-"}</td>
          <td>${t.rackAddress || "-"}</td>
          <td>${t.autoQc ? "Yes" : "No"}</td>
        </tr>`
      )
      .join("");
    win.document.write(
      `<html><head><title>${remnantOnly ? "Remnant Print" : "Taka Print"}</title>
      <style>body{font-family:sans-serif;padding:20px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #ccc;padding:6px 8px;font-size:12px;text-align:left}</style>
      </head><body>
      <h3>${remnantOnly ? "Remnant Print" : "Taka Details"} - ${editingMaterial?.materialName || ""}</h3>
      <p>Return No: ${returnNo || "-"} | Order No: ${orderNo || "-"} | Party: ${partyName || "-"}</p>
      <table><thead><tr><th>No.</th><th>Taka No.</th><th>Issued Taka.</th><th>Qty.</th><th>Return Type.</th><th>Basket.</th><th>Rack Address.</th><th>Auto QC.</th></tr></thead>
      <tbody>${rowsHtml}</tbody></table></body></html>`
    );
    win.document.close();
    win.focus();
    win.print();
  };

  const saveMaterialReturnModal = () => {
    if (!editingMaterialId) return;
    const sQty = Number(
      takaDrafts
        .filter((t) => t.returnType === "Short")
        .reduce((s, t) => s + toNum(t.qty), 0)
        .toFixed(2)
    );
    const rQty = Number(
      takaDrafts
        .filter((t) => t.returnType !== "Short")
        .reduce((s, t) => s + toNum(t.qty), 0)
        .toFixed(2)
    );
    setMaterials((prev) =>
      prev.map((m) => {
        if (m.id !== editingMaterialId) return m;
        const balanceQty = Number(
          Math.max(0, m.issuedQty - m.usedQty - sQty - rQty).toFixed(2)
        );
        return {
          ...m,
          shortQty: sQty,
          returnQty: rQty,
          balanceQty,
          takaEntries: takaDrafts,
        };
      })
    );
    setEditingMaterialId(null);
    toast.success("Taka details saved. Click Update/Save to store in database.");
  };

  const totalLayerCount = useMemo(
    () => Number(layers.reduce((s, l) => s + Number(l.layerCount || 0), 0).toFixed(2)),
    [layers]
  );
  const totalPcs = useMemo(
    () => Number(layers.reduce((s, l) => s + Number(l.totalPcs || 0), 0).toFixed(2)),
    [layers]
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
        orderId,
        orderNo,
        designSku,
        partyId: selectedPartyId || null,
        partyName,
        partyMobile,
        partyAddress,
        layers,
        materials,
        remarks,
        preparedBy,
        checkedBy,
      };
      if (isEdit) {
        await inHouseJobWorkLayerReturnService.update(editId, payload);
        toast.success("Layer & Material Return updated.");
      } else {
        await inHouseJobWorkLayerReturnService.create(payload);
        toast.success("Layer & Material Return saved.");
      }
      router.push("/dashboard/production/in-house/job-work/layer-return");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save record.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Layer & Material Return [ Job Work - In House ]">
      <div className="space-y-4 pb-10">
        {/* Top Header */}
        <div
          className={`${panel} px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {isEdit ? "Edit " : ""}Layer &amp; Material Return [ Job Work - In House ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage in house job work layer &amp; material return.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/in-house/job-work/layer-return")
              }
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-[#F4D37C]/30 bg-[#FAF8F3] dark:bg-[#1A160D] text-xs font-semibold text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to List
            </button>

            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-bold text-slate-800 dark:text-[#F4D37C]">
              {returnNo || "IHJWLR/2026-2027/0"}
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

        {/* Sub-header: Party / SKU chip */}
        <div className={`${panel} px-4 py-2.5 flex items-center justify-end`}>
          <button
            type="button"
            onClick={() => setPartyDrawerOpen(true)}
            className="inline-flex items-center gap-3 px-3.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#111827] border border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-center shrink-0">
              <Shirt className="w-4 h-4 text-[#B8860B] dark:text-[#F4D37C]" />
            </div>
            <div className="flex items-center gap-4 text-xs">
              {designSku && (
                <div>
                  <div className="text-[10px] font-semibold text-slate-500">SKU</div>
                  <div className="font-bold text-slate-900 dark:text-white max-w-[160px] truncate">
                    {designSku}
                  </div>
                </div>
              )}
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
            {/* Layer Details Card */}
            <div className={`${panel} overflow-hidden`}>
              <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {editPastBatchMode ? "Past Layer Details." : "Layer Details."}
                  </h2>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                      editPastBatchMode
                        ? "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30"
                        : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                    }`}
                  >
                    {editPastBatchMode ? "Edit Mode" : "New Mode"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditPastBatchMode((m) => !m);
                    setEditingPastRows(false);
                  }}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#B8860B] dark:text-[#F4D37C]" />
                  {editPastBatchMode ? "Add Batch" : "Edit Past Batch"}
                </button>
              </div>

              {editPastBatchMode && (
                <div className="px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#0B0F1A]/60 flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {designSku || "Batch Summary"} <span className="text-slate-400 mx-1">→</span>{" "}
                    <span className="text-[#8C6D1F] dark:text-[#F4D37C]">{totalPcs} PCS</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingPastRows((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      editingPastRows
                        ? "border-[#E8C16D] bg-[#F4D37C] text-[#111827]"
                        : "border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-[#FFF3D6] dark:hover:bg-[#262014]"
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    {editingPastRows ? "Editing" : "Edit"}
                  </button>
                </div>
              )}

              {editPastBatchMode && !editingPastRows ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1160px] text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#8C6D1F] dark:text-[#F4D37C] whitespace-nowrap">
                        <th className="py-2.5 px-2.5 text-left w-10">No.</th>
                        <th className="py-2.5 px-2.5 text-center w-14">Batch</th>
                        <th className="py-2.5 px-2.5 text-left w-36">Received Date</th>
                        <th className="py-2.5 px-2.5 text-left w-40">Material Name.</th>
                        <th className="py-2.5 px-2.5 text-left w-36">Taka / Tukda</th>
                        <th className="py-2.5 px-2.5 text-right w-24">Width (inch).</th>
                        <th className="py-2.5 px-2.5 text-right w-24">Length (mtr).</th>
                        <th className="py-2.5 px-2.5 text-right w-24">Weight (kg).</th>
                        <th className="py-2.5 px-2.5 text-center w-24">Configuration.</th>
                        <th className="py-2.5 px-2.5 text-right w-24">Pcs / Layer.</th>
                        <th className="py-2.5 px-2.5 text-right w-24">Layer Count.</th>
                        <th className="py-2.5 px-2.5 text-right w-24">Total PCS.</th>
                        <th className="py-2.5 px-2.5 text-right w-24">Used Qty.</th>
                        <th className="py-2.5 px-2.5 text-right w-24">Short Qty.</th>
                        <th className="py-2.5 px-2 text-center w-12" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                      {layers.length === 0 ? (
                        <tr>
                          <td colSpan={15} className="py-12 text-center">
                            <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                              <ClipboardList className="w-8 h-8 text-[#B8860B]/70 dark:text-[#F4D37C]/70" />
                              <span className="text-xs font-medium">No past layer batches</span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        layers.map((row, idx) => (
                          <tr key={row.id} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
                            <td className="py-2.5 px-2.5 text-slate-500">{idx + 1}</td>
                            <td className="py-2.5 px-2.5 text-center font-semibold text-slate-800 dark:text-slate-200">
                              {row.batchNo || idx + 1}
                            </td>
                            <td className="py-2.5 px-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {fmtDate(returnDate)}
                            </td>
                            <td className="py-2.5 px-2.5 font-semibold text-slate-900 dark:text-white">
                              {row.materialName || "-"}
                            </td>
                            <td className="py-2.5 px-2.5 text-slate-700 dark:text-slate-300">
                              {row.takaNo || "-"}
                            </td>
                            <td className="py-2.5 px-2.5 text-right tabular-nums">
                              {row.widthInch || 0}
                            </td>
                            <td className="py-2.5 px-2.5 text-right tabular-nums">
                              {row.lengthMtr || 0}
                            </td>
                            <td className="py-2.5 px-2.5 text-right tabular-nums">
                              {row.weightKg || 0}
                            </td>
                            <td className="py-2.5 px-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => setEditingPastRows(true)}
                                title="Edit batch configuration"
                                className="w-7 h-7 rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 inline-flex items-center justify-center transition cursor-pointer"
                              >
                                <ListChecks className="w-3.5 h-3.5" />
                              </button>
                            </td>
                            <td className="py-2.5 px-2.5 text-right tabular-nums">
                              {row.pcsPerLayer || 0}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-semibold tabular-nums">
                              {row.layerCount || 0}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-bold text-slate-900 dark:text-[#F4D37C] tabular-nums">
                              {row.totalPcs || 0}
                            </td>
                            <td className="py-2.5 px-2.5 text-right tabular-nums">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {row.usedQty || 0}
                              </div>
                              <div className="text-[10px] text-slate-500">{row.unit || "MTR"}</div>
                            </td>
                            <td className="py-2.5 px-2.5 text-right tabular-nums">
                              <div className="font-semibold text-rose-500">
                                {row.shortQty || 0}
                              </div>
                              <div className="text-[10px] text-slate-500">{row.unit || "MTR"}</div>
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => setEditingPastRows(true)}
                                title="Edit row"
                                className="w-7 h-7 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-white/[0.04] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-slate-900 dark:text-white">
                        <td colSpan={10} className="py-2.5 px-3">
                          Total. {layers.length}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums">
                          {totalLayerCount}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-slate-900 dark:text-[#F4D37C] tabular-nums">
                          {totalPcs}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums">
                          {layers.reduce((s, l) => s + Number(l.usedQty || 0), 0).toFixed(3)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-rose-500 tabular-nums">
                          {layers.reduce((s, l) => s + Number(l.shortQty || 0), 0).toFixed(1)}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1220px] table-fixed text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#8C6D1F] dark:text-[#F4D37C] whitespace-nowrap">
                      <th className="py-2.5 px-2.5 text-left w-11">No.</th>
                      <th className="py-2.5 px-2.5 text-left w-[150px]">
                        Material Name.
                      </th>
                      <th className="py-2.5 px-2.5 text-left w-16">Unit.</th>
                      <th className="py-2.5 px-2.5 text-left w-[118px]">Taka / Tukda</th>
                      <th className="py-2.5 px-2.5 text-right w-[104px]">Width (inch).</th>
                      <th className="py-2.5 px-2.5 text-right w-[108px]">Length (mtr).</th>
                      <th className="py-2.5 px-2.5 text-right w-[100px]">Weight (kg).</th>
                      <th className="py-2.5 px-2.5 text-right w-[98px]">Pcs / Layer.</th>
                      <th className="py-2.5 px-2.5 text-right w-[104px]">Layer Count.</th>
                      <th className="py-2.5 px-2.5 text-right w-[88px]">Total PCS.</th>
                      <th className="py-2.5 px-2.5 text-right w-[86px]">Used Qty.</th>
                      <th className="py-2.5 px-2.5 text-right w-[86px]">Short Qty.</th>
                      <th className="py-2.5 px-2.5 text-right w-[100px]">Balance Qty.</th>
                      <th className="py-2.5 px-2 text-center w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {layers.length === 0 ? (
                      <tr>
                        <td colSpan={14} className="py-14 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                            <ClipboardList className="w-8 h-8 text-[#B8860B]/70 dark:text-[#F4D37C]/70" />
                            <span className="text-xs font-medium">No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      layers.map((row, idx) => (
                        <tr key={row.id}>
                          <td className="py-2 px-2.5 text-slate-500">{idx + 1}</td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.materialName}
                              onChange={(e) =>
                                updateLayerField(row.id, "materialName", e.target.value)
                              }
                              placeholder="Material name"
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.unit}
                              onChange={(e) =>
                                updateLayerField(row.id, "unit", e.target.value)
                              }
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.takaNo}
                              onChange={(e) =>
                                updateLayerField(row.id, "takaNo", e.target.value)
                              }
                              placeholder="Taka/Tukda"
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.widthInch || ""}
                              onChange={(e) =>
                                updateLayerField(
                                  row.id,
                                  "widthInch",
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
                              value={row.lengthMtr || ""}
                              onChange={(e) =>
                                updateLayerField(
                                  row.id,
                                  "lengthMtr",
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
                              value={row.weightKg || ""}
                              onChange={(e) =>
                                updateLayerField(
                                  row.id,
                                  "weightKg",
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
                              value={row.pcsPerLayer || ""}
                              onChange={(e) =>
                                updateLayerField(
                                  row.id,
                                  "pcsPerLayer",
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
                              value={row.layerCount || ""}
                              onChange={(e) =>
                                updateLayerField(
                                  row.id,
                                  "layerCount",
                                  toNum(e.target.value)
                                )
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="py-2 px-2.5 text-right font-bold text-slate-900 dark:text-[#F4D37C] tabular-nums">
                            {row.totalPcs}
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.usedQty || ""}
                              onChange={(e) =>
                                updateLayerField(row.id, "usedQty", toNum(e.target.value))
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
                                updateLayerField(
                                  row.id,
                                  "shortQty",
                                  toNum(e.target.value)
                                )
                              }
                              className={`${cellInput} text-right text-rose-500`}
                            />
                          </td>
                          <td className="py-2 px-2.5 text-right font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                            {row.balanceQty}
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveLayer(row.id)}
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
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddLayer}
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-[#F4D37C]/50 bg-[#F4D37C]/15 text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] text-xs font-semibold transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayers([])}
                    className="inline-flex items-center h-8 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-white/[0.04] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-5 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 mr-1.5">
                      Total Layer Count.
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {totalLayerCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 mr-1.5">
                      Total PCS.
                    </span>
                    <span className="font-bold text-slate-900 dark:text-[#F4D37C] tabular-nums">
                      {totalPcs}
                    </span>
                  </div>
                  </div>
                </div>
                </>
              )}
            </div>

            {/* Material Used & Return Detail Card */}
            <div className={`${panel} overflow-hidden`}>
              <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Material Used &amp; Return Detail.
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#8C6D1F] dark:text-[#F4D37C] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-left w-12">No.</th>
                      <th className="py-2.5 px-3 text-left w-[240px]">Material Name.</th>
                      <th className="py-2.5 px-3 text-right w-28">Issued Qty.</th>
                      <th className="py-2.5 px-3 text-right w-28">Used Qty.</th>
                      <th className="py-2.5 px-3 text-right w-28">Short Qty.</th>
                      <th className="py-2.5 px-3 text-right w-28">Return Qty.</th>
                      <th className="py-2.5 px-3 text-right w-44">Consumption / Pcs.</th>
                      <th className="py-2.5 px-3 text-right w-28">Balance Qty.</th>
                      <th className="py-2.5 px-3 text-center w-20">Return.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {materials.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                            <ClipboardList className="w-8 h-8 text-[#B8860B]/70 dark:text-[#F4D37C]/70" />
                            <span className="text-xs font-medium">No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      materials.map((m, idx) => (
                        <tr key={m.id}>
                          <td className="py-3 px-3 text-slate-500">{idx + 1}</td>
                          <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                            {m.materialName}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {m.issuedQty}
                            </div>
                            <div className="text-[10px] text-slate-500">{m.unit}</div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {m.usedQty}
                            </div>
                            <div className="text-[10px] text-slate-500">{m.unit}</div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            <div className="font-bold text-rose-500">{m.shortQty}</div>
                            <div className="text-[10px] text-slate-500">{m.unit}</div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            <div className="font-bold text-emerald-500">{m.returnQty}</div>
                            <div className="text-[10px] text-slate-500">{m.unit}</div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                            <span className="font-semibold text-emerald-500 underline">
                              {m.actualConsumptionPerPcs.toFixed(2)}
                            </span>
                            <span className="mx-2 text-slate-500">|</span>
                            <span className="text-slate-700 dark:text-slate-300">
                              {m.stdConsumptionPerPcs.toFixed(2)} Mtr
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {m.balanceQty}
                            </div>
                            <div className="text-[10px] text-slate-500">{m.unit}</div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => openMaterialReturnModal(m)}
                              title="Edit Short / Return Qty"
                              className="w-8 h-8 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-white/[0.04] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] inline-flex items-center justify-center text-slate-700 dark:text-slate-200 transition cursor-pointer"
                            >
                              <ListChecks className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer Bar */}
            <div
              className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
            >
              <div className="flex flex-wrap items-center gap-3 flex-1">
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
                partyDrawerOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
              }`}
              onMouseDown={() => setPartyDrawerOpen(false)}
            />
            <aside
              className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-in-out overflow-hidden dark:border-white/[0.08] dark:bg-[#0B0E14] ${
                partyDrawerOpen ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"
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
                  {/* Select Party */}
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

                  {/* Party Info Card */}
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
                        <p className="line-clamp-2 font-semibold mt-0.5">{partyAddress || "—"}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pending Job Work Orders Table */}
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
                          <th className="py-2.5 px-3 text-center w-16">Select.</th>
                          <th className="py-2.5 px-3 text-left">Order No.</th>
                          <th className="py-2.5 px-3 text-left">Date.</th>
                          <th className="py-2.5 px-3 text-right">Qty.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                        {partyOrders.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-500">
                              No orders found for this party
                            </td>
                          </tr>
                        ) : (
                          partyOrders.map((ord, idx) => {
                            const active = ord.id === orderId;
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
                                <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                                  {ord.orderNo}
                                </td>
                                <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                                  {fmtDate(ord.orderDate)}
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

      {/* Taka Details Modal */}
      {editingMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-4xl rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#11151E] shadow-2xl p-5 space-y-4">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Taka Details
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Manage taka entries for this item. Press Enter in Qty field to add new taka.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMaterialId(null)}
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#0B0F18]">
              <table className="w-full min-w-[780px] text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-[11px] font-bold text-[#8C6D1F] dark:text-slate-200 whitespace-nowrap">
                    <th className="py-2.5 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={
                          takaDrafts.length > 0 &&
                          selectedTakaIds.length === takaDrafts.length
                        }
                        onChange={(e) =>
                          setSelectedTakaIds(
                            e.target.checked ? takaDrafts.map((t) => t.id) : []
                          )
                        }
                        className="accent-[#E8C16D] cursor-pointer"
                      />
                    </th>
                    <th className="py-2.5 px-2.5 text-left w-20">Taka No.</th>
                    <th className="py-2.5 px-2.5 text-left w-36">Issued Taka.</th>
                    <th className="py-2.5 px-2.5 text-right w-28">Qty.</th>
                    <th className="py-2.5 px-2.5 text-left w-32">Return Type.</th>
                    <th className="py-2.5 px-2.5 text-left w-36">Basket.</th>
                    <th className="py-2.5 px-2.5 text-left w-36">Rack Address.</th>
                    <th className="py-2.5 px-2 w-10" />
                    <th className="py-2.5 px-3 text-center w-20">Auto QC.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                  {takaDrafts.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={selectedTakaIds.includes(row.id)}
                          onChange={(e) =>
                            setSelectedTakaIds((prev) =>
                              e.target.checked
                                ? [...prev, row.id]
                                : prev.filter((id) => id !== row.id)
                            )
                          }
                          className="accent-[#E8C16D] cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-2.5 text-slate-600 dark:text-slate-300 font-medium">
                        {row.takaNo || "-"}
                      </td>
                      <td className="py-2 px-2">
                        <ThemeSelectDropdown
                          value={row.issuedTaka}
                          onChange={(val) => {
                            handleUpdateTaka(row.id, "issuedTaka", val);
                            if (!row.takaNo) {
                              handleUpdateTaka(row.id, "takaNo", val);
                            }
                          }}
                          options={issuedTakaOptions}
                          placeholder="Select..."
                          searchable
                          usePortal
                          className="w-full"
                          buttonClassName="h-8 sm:h-8 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-2.5 text-xs font-medium dark:border-white/[0.1] dark:bg-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          value={row.qty}
                          onChange={(e) =>
                            handleUpdateTaka(row.id, "qty", toNum(e.target.value))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddTaka();
                            }
                          }}
                          className={`${cellInput} text-right`}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <ThemeSelectDropdown
                          value={row.returnType}
                          onChange={(val) => handleUpdateTaka(row.id, "returnType", val)}
                          options={[
                            { value: "Inventory", label: "Inventory" },
                            { value: "Remnant", label: "Remnant" },
                            { value: "Scrap", label: "Scrap" },
                            { value: "Short", label: "Short" },
                          ]}
                          usePortal
                          className="w-full"
                          buttonClassName="h-8 sm:h-8 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-2.5 text-xs font-medium dark:border-white/[0.1] dark:bg-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={row.basket}
                          onChange={(e) =>
                            handleUpdateTaka(row.id, "basket", e.target.value)
                          }
                          placeholder="Select Basket"
                          className={cellInput}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={row.rackAddress}
                          onChange={(e) =>
                            handleUpdateTaka(row.id, "rackAddress", e.target.value)
                          }
                          placeholder="Select Rack"
                          className={cellInput}
                        />
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveTaka(row.id)}
                          className="w-7 h-7 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(row.autoQc)}
                          onChange={(e) =>
                            handleUpdateTaka(row.id, "autoQc", e.target.checked)
                          }
                          className="accent-[#E8C16D] cursor-pointer"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Taka Count: <span className="text-slate-900 dark:text-white">{takaDrafts.length}</span>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleAddTaka}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Taka
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePrintTaka(false)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintTaka(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Remnant Print
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMaterialId(null)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.1] transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close
                </button>
                <button
                  type="button"
                  onClick={saveMaterialReturnModal}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold shadow-sm transition cursor-pointer"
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
          onClose={() => setLedgerModalOpen(false)}
          onPartyCreated={handlePartyCreated}
        />
      )}
    </DashboardLayout>
  );
}
