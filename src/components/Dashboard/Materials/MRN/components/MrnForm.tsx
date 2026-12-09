"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Barcode,
  ClipboardList,
  Eye,
  List,
  Plus,
  Save,
  Trash2,
  Undo2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import ReactSelect, { SelectOption } from "@/components/ui/ReactSelect";
import Pagination from "@/components/ui/Pagination";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import MaterialSkuDropdown from "@/components/Dashboard/Purchase/Material/Order/components/MaterialSkuDropdown";
import {
  MaterialCatalogOption,
  MaterialOrderParty,
} from "@/components/Dashboard/Purchase/Material/Order/types/materialOrder.types";
import { materialOrderService } from "@/components/Dashboard/Purchase/Material/Order/services/materialOrder.service";
import { getCurrentUserName } from "@/utils/auth";
import {
  MaterialReturnNote,
  MaterialReturnNoteItem,
  MrnBasketEntry,
  MrnLotDetail,
  MrnMetaData,
  MrnTakaEntry,
} from "../types/mrn.types";
import { mrnService } from "../services/mrn.service";
import MrnTakaBasketModal from "./MrnTakaBasketModal";

interface MrnFormProps {
  initialNote?: MaterialReturnNote | null;
  onBack: () => void;
  onSaved: () => void;
}

function getTodayStr() {
  return new Date().toISOString().split("T")[0];
}

function createEmptyItem(itemNo: number): MaterialReturnNoteItem {
  return {
    itemNo,
    materialId: null,
    sku: "",
    materialName: "",
    unit: "KG",
    issuedQty: 0,
    returnQty: 0,
    rate: 0,
    amount: 0,
    width: 0,
    gsm: 0,
    takaDetails: [],
    basketDetails: [],
    basketEnabled: false,
  };
}

export default function MrnForm({ initialNote, onBack, onSaved }: MrnFormProps) {
  const isEdit = Boolean(initialNote?.id);
  const todayStr = useMemo(() => getTodayStr(), []);

  const [mrnNo, setMrnNo] = useState(initialNote?.mrnNo || "");
  const [returnDate, setReturnDate] = useState(() =>
    initialNote?.returnDate
      ? String(initialNote.returnDate).split("T")[0]
      : todayStr
  );
  const [department, setDepartment] = useState(initialNote?.department || "");
  const [selectedLots, setSelectedLots] = useState<MrnLotDetail[]>(() =>
    Array.isArray(initialNote?.lotDetails) ? initialNote.lotDetails : []
  );

  const [preparedBy, setPreparedBy] = useState(
    initialNote?.preparedBy || getCurrentUserName()
  );
  const [checkedBy, setCheckedBy] = useState(initialNote?.checkedBy || "");

  const [items, setItems] = useState<MaterialReturnNoteItem[]>(() =>
    initialNote?.items && initialNote.items.length > 0
      ? initialNote.items.map((it, idx) => ({
          itemNo: it.itemNo || idx + 1,
          materialId: it.materialId || null,
          sku: it.sku || "",
          materialName: it.materialName || it.sku || "",
          unit: (it.unit || "KG").toUpperCase(),
          issuedQty: Number(it.issuedQty) || 0,
          returnQty: Number(it.returnQty) || 0,
          rate: Number(it.rate) || 0,
          amount: Number(it.amount) || 0,
          width: Number(it.width) || 0,
          gsm: Number(it.gsm) || 0,
          takaDetails: Array.isArray(it.takaDetails) ? it.takaDetails : [],
          basketDetails: Array.isArray(it.basketDetails) ? it.basketDetails : [],
          basketEnabled: Boolean(it.basketEnabled),
        }))
      : []
  );

  const [scanBarcode, setScanBarcode] = useState("");
  const [itemPage, setItemPage] = useState(1);
  const [itemLimit, setItemLimit] = useState(10);

  const [parties, setParties] = useState<MaterialOrderParty[]>([]);
  const [selectedParty, setSelectedParty] = useState<MaterialOrderParty | null>(
    () =>
      initialNote?.partyId || initialNote?.partyName
        ? {
            id: initialNote.partyId || "",
            partyName:
              initialNote.party?.partyName || initialNote.partyName || "",
            phone:
              initialNote.party?.phone || initialNote.partyMobile || undefined,
            gstNumber:
              initialNote.party?.gstin || initialNote.partyGst || undefined,
            addressLine1:
              initialNote.party?.addressLine1 ||
              initialNote.partyAddress ||
              undefined,
            city: initialNote.party?.city || undefined,
            state: initialNote.party?.state || undefined,
          }
        : null
  );
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const [materials, setMaterials] = useState<MaterialCatalogOption[]>([]);
  const [meta, setMeta] = useState<MrnMetaData>({
    departments: [],
    baskets: [],
    lots: [],
    staffUsers: [],
  });
  const [saving, setSaving] = useState(false);
  const [detailModalIdx, setDetailModalIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    if (!isEdit) {
      mrnService
        .getNextMrnNo()
        .then((n) => {
          if (active) setMrnNo(n);
        })
        .catch(() => {});
    }

    mrnService
      .getMeta()
      .then((m) => {
        if (!active) return;
        setMeta(m);
        if (Array.isArray(m.variantMaterials)) {
          setMaterials(m.variantMaterials);
        }
      })
      .catch(() => {});

    materialOrderService
      .getParties()
      .then((list) => {
        if (active) setParties(list);
      })
      .catch(() => {});

    if (!isEdit) {
      const currentName = getCurrentUserName();
      if (currentName && currentName !== "System") {
        setPreparedBy(currentName);
      }
    }

    return () => {
      active = false;
    };
  }, [isEdit]);

  const departmentOptions: ThemeSelectOption[] = useMemo(() => {
    const base = meta.departments || [];
    const merged = Array.from(
      new Set([
        ...base,
        "Cutting",
        "Stitching",
        "Finishing",
        "Mill Process",
        "Store",
        ...(department ? [department] : []),
      ])
    ).filter(Boolean);
    return merged.map((d) => ({ value: d, label: d }));
  }, [meta.departments, department]);

  const staffOptions: ThemeSelectOption[] = useMemo(() => {
    const opts = (meta.staffUsers || []).map((u) => ({
      value: u.fullName || u.username,
      label: u.fullName || u.username,
    }));
    if (preparedBy && !opts.some((o) => o.value === preparedBy)) {
      opts.unshift({ value: preparedBy, label: preparedBy });
    }
    if (checkedBy && !opts.some((o) => o.value === checkedBy)) {
      opts.push({ value: checkedBy, label: checkedBy });
    }
    return opts;
  }, [meta.staffUsers, preparedBy, checkedBy]);

  const partySelectOptions: SelectOption[] = useMemo(
    () =>
      parties.map((p) => ({
        value: p.id,
        label: p.partyName,
        meta: p.gstNumber || p.phone || p.city || "",
      })),
    [parties]
  );

  const handleAddRow = () => {
    setItems((prev) => {
      const next = [...prev, createEmptyItem(prev.length + 1)];
      setItemPage(Math.max(1, Math.ceil(next.length / itemLimit)));
      return next;
    });
  };

  const handleRemoveRow = (idx: number) => {
    setItems((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((r, i) => ({ ...r, itemNo: i + 1 }))
    );
  };

  const handleSelectMaterial = (idx: number, mat: MaterialCatalogOption | null) => {
    if (!mat) return;
    const skuVal = mat.sku || mat.masterSku || mat.materialName || "";
    const nameVal = mat.materialName || skuVal;
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const unitStr = (mat.unit || "KG").toUpperCase();
        const nextRate =
          Number((mat as any).purchaseRate ?? (mat as any).rate) || row.rate || 0;
        const nextQty = Number(row.returnQty) || 0;
        return {
          ...row,
          materialId: mat.id || null,
          sku: skuVal,
          materialName: nameVal,
          unit: unitStr,
          rate: nextRate,
          amount: Math.round(nextQty * nextRate * 100) / 100,
        };
      })
    );
  };

  const updateRowField = (
    idx: number,
    patch: Partial<MaterialReturnNoteItem>
  ) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        next.amount =
          Math.round((Number(next.returnQty) || 0) * (Number(next.rate) || 0) * 100) /
          100;
        return next;
      })
    );
  };

  const handleSaveDetailModal = (data: {
    takaDetails: MrnTakaEntry[];
    basketDetails: MrnBasketEntry[];
    basketEnabled: boolean;
    totalQty: number;
    avgWidth: number;
    avgGsm: number;
  }) => {
    if (detailModalIdx === null) return;
    setItems((prev) =>
      prev.map((row, idx) => {
        if (idx !== detailModalIdx) return row;
        const nextQty = data.totalQty > 0 ? data.totalQty : row.returnQty;
        return {
          ...row,
          takaDetails: data.takaDetails,
          basketDetails: data.basketDetails,
          basketEnabled: data.basketEnabled,
          returnQty: nextQty,
          width: data.avgWidth > 0 ? data.avgWidth : row.width,
          gsm: data.avgGsm > 0 ? data.avgGsm : row.gsm,
          amount: Math.round(nextQty * (Number(row.rate) || 0) * 100) / 100,
        };
      })
    );
    setDetailModalIdx(null);
  };

  const handleToggleLot = (lot: MrnMetaData["lots"][0]) => {
    setSelectedLots((prev) => {
      const exists = prev.some((l) => l.lotNo === lot.lotNo);
      if (exists) return prev.filter((l) => l.lotNo !== lot.lotNo);
      return [
        ...prev,
        {
          lotId: lot.id,
          lotNo: lot.lotNo,
          productSku: lot.productSku,
          masterSku: lot.masterSku,
          quantity: lot.quantity,
        },
      ];
    });
  };

  const handleScanBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const code = scanBarcode.trim();
    if (!code) return;
    const matchedMat = materials.find(
      (m) =>
        (m.sku || "").toLowerCase() === code.toLowerCase() ||
        (m.materialName || "").toLowerCase().includes(code.toLowerCase())
    );
    if (matchedMat) {
      const skuVal = matchedMat.sku || matchedMat.masterSku || matchedMat.materialName || "";
      const nameVal = matchedMat.materialName || skuVal;
      setItems((prev) => [
        ...prev,
        {
          ...createEmptyItem(prev.length + 1),
          materialId: matchedMat.id || null,
          sku: skuVal,
          materialName: nameVal,
          unit: (matchedMat.unit || "KG").toUpperCase(),
          rate: Number((matchedMat as any).purchaseRate ?? (matchedMat as any).rate) || 0,
        },
      ]);
      toast.success(`Added ${nameVal}`);
      setScanBarcode("");
      return;
    }
    toast.error(`No material matched "${code}"`);
  };

  const filteredItemsWithIdx = useMemo(() => {
    const q = scanBarcode.trim().toLowerCase();
    return items
      .map((item, realIdx) => ({ item, realIdx }))
      .filter(({ item }) => {
        if (!q) return true;
        return (
          item.sku.toLowerCase().includes(q) ||
          item.materialName.toLowerCase().includes(q)
        );
      });
  }, [items, scanBarcode]);

  const pagedItems = useMemo(() => {
    const start = (itemPage - 1) * itemLimit;
    return filteredItemsWithIdx.slice(start, start + itemLimit);
  }, [filteredItemsWithIdx, itemPage, itemLimit]);

  const totalReturnQty = useMemo(
    () => items.reduce((s, r) => s + (Number(r.returnQty) || 0), 0),
    [items]
  );

  const totalAmount = useMemo(
    () => items.reduce((s, r) => s + (Number(r.amount) || 0), 0),
    [items]
  );

  const handleSubmit = async () => {
    if (!isEdit && (!selectedParty || !selectedParty.partyName?.trim())) {
      toast.error("Please select a Party Name before creating.");
      setPartyDrawerOpen(true);
      return;
    }

    const validItems = items.filter((it) => it.sku && it.sku.trim().length > 0);
    if (validItems.length === 0) {
      toast.error("Please add at least one material item.");
      return;
    }

    const partyAddr = selectedParty
      ? [selectedParty.addressLine1, selectedParty.city, selectedParty.state]
          .filter(Boolean)
          .join(", ")
      : "";

    const payload = {
      mrnNo: mrnNo.trim(),
      returnDate,
      department: department || null,
      lotDetails: selectedLots,
      partyId: selectedParty?.id || null,
      partyName: selectedParty?.partyName || null,
      partyMobile: selectedParty?.phone || null,
      partyAddress: partyAddr || null,
      partyGst: selectedParty?.gstNumber || null,
      preparedBy: preparedBy || null,
      checkedBy: checkedBy || null,
      items: validItems.map((it, idx) => ({
        ...it,
        itemNo: idx + 1,
      })),
    };

    try {
      setSaving(true);
      if (isEdit && initialNote?.id) {
        await mrnService.updateMrn(initialNote.id, payload);
        toast.success(`Updated ${mrnNo}`);
      } else {
        await mrnService.createMrn(payload);
        toast.success(`Created ${mrnNo}`);
      }
      onSaved();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Material Return Note");
    } finally {
      setSaving(false);
    }
  };

  const thClass =
    "py-2.5 sm:py-3 px-2 border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 whitespace-nowrap";
  const tdClass =
    "py-2 px-2 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0 align-middle";

  return (
    <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden">
      {/* 1. Top Header Card matching MIN & UI.md */}
      <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
            <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <Undo2 className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white truncate">
                MRN [ Material Return Note ]
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Manage Return Material Note
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5 w-full lg:w-auto lg:ml-auto">
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/20 active:scale-[0.98] cursor-pointer min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Back to List</span>
            </button>

            <div className="w-full sm:w-auto h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-xs sm:text-sm flex items-center justify-center select-all">
              {mrnNo || "MRN/2026-2027/1"}
            </div>

            <div className="w-full sm:w-36">
              <DatePicker
                allowInput
                value={returnDate}
                onChange={(_, dateStr) => setReturnDate(dateStr || todayStr)}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-full"
                buttonClassName="h-10 sm:h-11 px-2.5 rounded-2xl text-xs sm:text-sm font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] px-4 sm:px-6 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-md cursor-pointer min-h-[40px] shrink-0 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Saving..." : isEdit ? "Update" : "Save"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Meta Bar */}
      <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
        {/* Mobile & Tablet (< lg) Header Row */}
        <div className="flex items-center justify-between gap-2 mb-3 lg:hidden">
          <h2 className="text-sm font-bold text-[#0A0E1A] dark:text-white">
            Return details
          </h2>
          <button
            type="button"
            onClick={() => setPartyDrawerOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-full text-xs font-bold transition-all shadow-xs active:scale-[0.98] cursor-pointer border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-1 ring-[#E8C16D]/25"
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[140px]">
              {selectedParty ? selectedParty.partyName : "Select Party"}
            </span>
          </button>
        </div>

        <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:flex lg:flex-wrap lg:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
            <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2 w-full lg:w-auto">
              <label className="text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 lg:text-[#0A0E1A] lg:dark:text-slate-200 whitespace-nowrap">
                Department
              </label>
              <div className="w-full lg:w-auto lg:min-w-[190px]">
                <ThemeSelectDropdown
                  value={department}
                  onChange={setDepartment}
                  options={departmentOptions}
                  placeholder="Select Department"
                  className="w-full"
                  buttonClassName="w-full h-10 sm:h-11 px-3.5 text-xs font-semibold rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                  menuClassName="w-full min-w-[210px]"
                  usePortal
                />
              </div>
            </div>

            {selectedLots.length > 0 && (
              <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2 w-full lg:w-auto">
                <label className="text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 lg:text-[#0A0E1A] lg:dark:text-slate-200 whitespace-nowrap">
                  Lots
                </label>
                <span className="w-full lg:w-auto inline-flex h-10 sm:h-11 items-center px-3.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] font-mono text-xs font-bold text-[#B88728] dark:text-[#E8C16D] select-all truncate">
                  {selectedLots.map((l) => l.lotNo).join(", ")}
                </span>
              </div>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-2 w-auto ml-auto">
            <button
              type="button"
              onClick={() => setPartyDrawerOpen(true)}
              className="w-auto inline-flex items-center justify-center gap-2 h-10 sm:h-11 px-4 rounded-2xl text-xs font-bold transition-all shadow-xs active:scale-[0.98] cursor-pointer border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/25"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-[180px]">
                {selectedParty ? selectedParty.partyName : "Select Party"}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. Main Table Card + Slide-over Party Details Drawer */}
      <div className="relative flex-1 min-h-[280px] flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
        {/* Mobile & Tablet (< lg): Card Layout */}
        <div className="lg:hidden flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between md:hidden">
            <h2 className="text-sm font-bold text-[#0A0E1A] dark:text-white">
              Items ({items.length})
            </h2>
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
              Showing {pagedItems.length} of {items.length}
            </span>
          </div>

          {items.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              <div className="flex flex-col items-center justify-center gap-2">
                <ClipboardList className="w-9 h-10 sm:h-11 text-[#E8C16D]/60" />
                <span>
                  No data available. Click &ldquo;+ Add&rdquo; below to add materials.
                </span>
              </div>
            </div>
          ) : (
            pagedItems.map(({ item: row, realIdx }) => {
              const unitLabel = (row.unit || "KG").toUpperCase();
              const hasDetails = row.takaDetails.length > 0 || row.basketDetails.length > 0;

              return (
                <div
                  key={realIdx}
                  className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/35 dark:bg-[#080B11]/60 p-3 sm:p-3.5 space-y-2.5"
                >
                  {/* Row 1: Index + Material SKU Dropdown + Delete */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-400 dark:text-slate-500 w-5 shrink-0 text-center">
                      {realIdx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <MaterialSkuDropdown
                        value={row.sku}
                        category=""
                        materials={materials}
                        onSelectMaterial={(mat) => handleSelectMaterial(realIdx, mat)}
                        onSelectCustom={(skuText) => {
                          updateRowField(realIdx, {
                            sku: skuText,
                            materialName: skuText,
                          });
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(realIdx)}
                      title="Remove row"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Row 2: Issued Qty + Unit + Amount */}
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-x-3 gap-y-2 pb-2.5 border-b border-[#F0EAE0] dark:border-white/[0.06] text-xs">
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        Issued qty
                      </div>
                      <div className="font-mono font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                        {Number(row.issuedQty || 0)}{" "}
                        <span className="text-[10px] font-semibold text-slate-400">{unitLabel}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        Amount
                      </div>
                      <div className="font-mono font-bold text-[#B88728] dark:text-[#E8C16D] mt-0.5">
                        ₹{" "}
                        {(Number(row.amount) || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Row 3: Return Qty, Rate, Width, GSM */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Return qty ({unitLabel})
                      </label>
                      <input
                        aria-label="Return qty"
                        type="number"
                        min={0}
                        step="any"
                        value={row.returnQty || 0}
                        onChange={(e) =>
                          updateRowField(realIdx, {
                            returnQty: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 px-3 text-left font-mono font-bold text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Rate
                      </label>
                      <input
                        aria-label="Rate"
                        type="number"
                        min={0}
                        step="any"
                        value={row.rate || 0}
                        onChange={(e) =>
                          updateRowField(realIdx, {
                            rate: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 px-3 text-left font-mono font-bold text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Width
                      </label>
                      <input
                        aria-label="Width"
                        type="number"
                        min={0}
                        step="any"
                        value={row.width || 0}
                        onChange={(e) =>
                          updateRowField(realIdx, {
                            width: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 px-3 text-left font-mono text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        GSM
                      </label>
                      <input
                        aria-label="GSM"
                        type="number"
                        min={0}
                        step="any"
                        value={row.gsm || 0}
                        onChange={(e) =>
                          updateRowField(realIdx, {
                            gsm: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 px-3 text-left font-mono text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                  </div>

                  {/* Row 4: Detail button */}
                  <div className="flex items-center md:justify-end pt-0.5">
                    <button
                      type="button"
                      onClick={() => setDetailModalIdx(realIdx)}
                      className={`w-full md:w-auto inline-flex h-9 md:px-3.5 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        hasDetails
                          ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                          : "border-rose-300/60 dark:border-rose-500/30 bg-rose-50/50 dark:bg-rose-500/10 text-rose-500"
                      }`}
                    >
                      <List className="w-3.5 h-3.5 shrink-0" />
                      <span>Detail</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Laptop & Desktop (>= lg): Table Layout */}
        <div className="hidden lg:block w-full flex-1 min-h-0 overflow-y-auto overflow-x-auto xl:overflow-x-hidden custom-scrollbar">
          <table className="w-full text-left border-collapse font-sans">
            <thead>
 <tr className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
 <th className={`${thClass} w-10 text-left`}>No.</th>
 <th className={`${thClass} min-w-[200px]`}>Material / Service.</th>
 <th className={`${thClass} text-left w-24`}>Issued Qty.</th>
 <th className={`${thClass} text-left w-28`}>Return Qty.</th>
 <th className={`${thClass} text-left w-14`} />
 <th className={`${thClass} text-left w-24`}>Rate.</th>
 <th className={`${thClass} text-left w-28`}>Amount.</th>
 <th className={`${thClass} text-left w-20`}>Width.</th>
 <th className={`${thClass} text-left w-20`}>GSM.</th>
 <th className={`${thClass} text-left w-16`}>Detail.</th>
 <th className={`${thClass} text-left w-12`} />
 </tr>
 </thead>
            <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <ClipboardList className="w-9 h-10 sm:h-11 text-[#E8C16D]/60" />
                      <span>
                        No data available. Click &ldquo;+ Add&rdquo; below to add materials.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                pagedItems.map(({ item: row, realIdx }) => (
                  <tr
                    key={realIdx}
                    className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.02]"
                  >
                    <td className={`${tdClass} text-left font-mono text-slate-500`}>
                      {realIdx + 1}
                    </td>
                    <td className={tdClass}>
                      <MaterialSkuDropdown
                        value={row.sku}
                        category=""
                        materials={materials}
                        onSelectMaterial={(mat) => handleSelectMaterial(realIdx, mat)}
                        onSelectCustom={(skuText) => {
                          updateRowField(realIdx, {
                            sku: skuText,
                            materialName: skuText,
                          });
                        }}
                      />
                    </td>
                    <td className={`${tdClass} text-left font-mono text-slate-600 dark:text-slate-300`}>
                      <div className="font-bold text-[#0A0E1A] dark:text-white">
                        {Number(row.issuedQty || 0)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {(row.unit || "KG").toUpperCase()}
                      </div>
                    </td>
                    <td className={tdClass}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        value={row.returnQty || 0}
                        onChange={(e) =>
                          updateRowField(realIdx, {
                            returnQty: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={`${tdClass} text-left font-bold text-slate-500 dark:text-slate-400`}>
                      {(row.unit || "KG").toUpperCase()}
                    </td>
                    <td className={tdClass}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        value={row.rate || 0}
                        onChange={(e) =>
                          updateRowField(realIdx, {
                            rate: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={`${tdClass} text-left font-mono font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap`}>
                      ₹{" "}
                      {(Number(row.amount) || 0).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className={tdClass}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        value={row.width || 0}
                        onChange={(e) =>
                          updateRowField(realIdx, {
                            width: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={tdClass}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        value={row.gsm || 0}
                        onChange={(e) =>
                          updateRowField(realIdx, {
                            gsm: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={`${tdClass} text-left`}>
                      <button
                        type="button"
                        onClick={() => setDetailModalIdx(realIdx)}
                        title="Taka & Basket Details"
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                          row.takaDetails.length > 0 || row.basketDetails.length > 0
                            ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                            : "border-rose-300/60 dark:border-rose-500/30 bg-rose-50/50 dark:bg-rose-500/10 text-rose-500"
                        }`}
                      >
                        <List className="w-4 h-4" />
                      </button>
                    </td>
                    <td className={`${tdClass} text-left`}>
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(realIdx)}
                        title="Remove row"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-300/60 dark:border-rose-500/30 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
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

        {/* Add Row + Barcode + Totals Summary */}
        <div className="shrink-0 flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-2.5 sm:gap-3 p-3.5 border-t border-[#F0EAE0] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11]/80">
          <div className="flex items-center gap-2.5 w-full lg:flex-1 min-w-0">
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex h-10 sm:h-11 items-center gap-1.5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] px-4 text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>

            <div className="relative flex-1 lg:max-w-sm min-w-[140px]">
              <Barcode className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input aria-label="Scan Barcode"
                type="text"
                value={scanBarcode}
                onChange={(e) => setScanBarcode(e.target.value)}
                onKeyDown={handleScanBarcodeEnter}
                placeholder="Scan Barcode"
                className="w-full h-10 sm:h-11 pl-10 pr-8 text-xs font-medium rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 focus:border-[#E8C16D] transition-all"
              />
              {scanBarcode && (
                <button
                  type="button"
                  onClick={() => setScanBarcode("")}
                  title="Clear barcode"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between md:justify-start gap-3 sm:gap-4 text-xs font-bold text-[#0A0E1A] dark:text-slate-100 shrink-0 w-full lg:w-auto">
            <span>
              <span className="text-slate-500 dark:text-slate-400 font-semibold mr-1">
                Total Items:
              </span>
              <span className="font-mono">{items.length}</span>
            </span>
            <span>
              <span className="text-slate-500 dark:text-slate-400 font-semibold mr-1">
                Total Quantity:
              </span>
              <span className="font-mono text-[#B88728] dark:text-[#E8C16D]">
                {totalReturnQty.toFixed(2)}
              </span>
            </span>
            <span>
              <span className="text-slate-500 dark:text-slate-400 font-semibold mr-1">
                Total Amount:
              </span>
              <span className="font-mono text-[#B88728] dark:text-[#E8C16D]">
                ₹{" "}
                {totalAmount.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </span>
          </div>
        </div>

        {/* Pagination for Items */}
        <Pagination
          page={itemPage}
          totalPages={Math.max(1, Math.ceil(filteredItemsWithIdx.length / itemLimit))}
          total={filteredItemsWithIdx.length}
          limit={itemLimit}
          options={[10, 20, 50]}
          itemName="items"
          variant="dark"
          className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 py-2.5 dark:border-white/[0.08]"
          onPageChange={setItemPage}
          onLimitChange={(l) => {
            setItemLimit(l);
            setItemPage(1);
          }}
        />

        {/* Slide-over Party Details Drawer */}
        <div
          className={`absolute inset-0 z-30 bg-black/40 backdrop-blur-[1px] transition-opacity duration-200 ${
            partyDrawerOpen
              ? "opacity-100 pointer-events-auto"
              : "opacity-0 pointer-events-none"
          }`}
          onClick={() => setPartyDrawerOpen(false)}
        />
        <div
          className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-md sm:max-w-lg bg-white dark:bg-[#0B0E14] border-l border-[#E7E0D2] dark:border-white/[0.08] shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out ${
            partyDrawerOpen
              ? "translate-x-0 pointer-events-auto"
              : "translate-x-full pointer-events-none"
          }`}
        >
          <div className="flex items-center justify-between px-5 sm:px-6 pt-5 pb-3 border-b border-[#E7E0D2] dark:border-white/[0.08] shrink-0">
            <h2 className="text-base sm:text-lg font-bold text-[#0A0E1A] dark:text-white">
              Party Details
            </h2>
            <button
              type="button"
              onClick={() => setPartyDrawerOpen(false)}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5">
                Select Party <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <ReactSelect
                    options={partySelectOptions}
                    value={
                      partySelectOptions.find((o) => o.value === selectedParty?.id) ||
                      null
                    }
                    onChange={(opt: any) => {
                      const found = parties.find((p) => p.id === opt?.value) || null;
                      setSelectedParty(found);
                    }}
                    placeholder="Select..."
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setLedgerModalOpen(true)}
                  title="Add New Party"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#131B2E] cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/50 dark:bg-[#080B11] flex items-center justify-center min-h-[108px]">
                <User className="w-8 h-8 text-slate-400 dark:text-slate-500" />
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-400">
                    Name
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                    {selectedParty?.partyName || "—"}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-400">
                    Mobile
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                    {selectedParty?.phone || "—"}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-400">
                    Address
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                    {selectedParty
                      ? [selectedParty.addressLine1, selectedParty.city]
                          .filter(Boolean)
                          .join(", ") || "—"
                      : "—"}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-400">
                    GST
                  </div>
                  <div className="mt-0.5 text-xs font-mono font-bold text-[#0A0E1A] dark:text-white truncate">
                    {selectedParty?.gstNumber || "—"}
                  </div>
                </div>
              </div>
            </div>

            {/* Pending Orders / Lots */}
            <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
              <table className="w-full text-left border-collapse text-xs font-sans">
                <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] font-bold text-[#6A4D1D] dark:text-[#E8C16D] text-xs sm:text-sm">
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-10">No.</th>
 <th className="py-2.5 sm:py-3 px-2 w-8 text-left" />
 <th className="py-2.5 sm:py-3 px-2.5 text-left">Lot No.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">Department.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">Total Qty.</th>
 </tr>
 </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                  {(meta.lots || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-400">
                        <div className="flex flex-col items-center gap-1.5">
                          <ClipboardList className="w-7 h-7 text-[#E8C16D]/60" />
                          <span>No pending orders</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    meta.lots.map((lot, idx) => {
                      const checked = selectedLots.some((l) => l.lotNo === lot.lotNo);
                      return (
                        <tr
                          key={lot.id}
                          onClick={() => handleToggleLot(lot)}
                          className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] cursor-pointer"
                        >
                          <td className="py-2 px-2.5 text-left font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2 text-left">
                            <input aria-label="Select item"
                              type="checkbox"
                              checked={checked}
                              onChange={() => {}}
                              className="accent-[#B88728] dark:accent-[#E8C16D]"
                            />
                          </td>
                          <td className="py-2 px-2.5 font-mono font-bold text-[#B88728] dark:text-[#E8C16D] text-left">
                            {lot.lotNo}
                          </td>
                          <td className="py-2 px-2.5 text-slate-600 dark:text-slate-300 text-left">
                            {department || "-"}
                          </td>
                          <td className="py-2 px-2.5 text-left font-mono font-bold">
                            {lot.quantity}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex justify-end shrink-0">
            <button
              type="button"
              onClick={() => setPartyDrawerOpen(false)}
              className="h-10 sm:h-11 px-6 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] text-xs font-bold cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      </div>

      {/* 4. Bottom Footer Bar */}
      <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="grid grid-cols-2 md:grid-cols-2 xl:flex xl:flex-wrap xl:items-center gap-2.5 sm:gap-4 flex-1">
            <div className="flex flex-col items-start gap-1.5 xl:flex-row xl:items-center xl:gap-2.5 w-full xl:w-auto">
              <label className="text-[11px] xl:text-xs font-bold text-slate-600 dark:text-slate-300 xl:text-[#0A0E1A] xl:dark:text-slate-200 whitespace-nowrap">
                Prepared By
              </label>
              <input aria-label="Prepared By"
                type="text"
                value={preparedBy}
                disabled
                readOnly
                className="h-10 sm:h-11 w-full xl:w-48 px-3.5 text-xs font-bold rounded-2xl bg-[#F7F5F0] dark:bg-[#131B2E] border border-[#E7E0D2] dark:border-white/[0.12] text-[#0A0E1A] dark:text-slate-100 cursor-not-allowed select-text"
              />
            </div>

            <div className="flex flex-col items-start gap-1.5 xl:flex-row xl:items-center xl:gap-2.5 w-full xl:w-auto">
              <label className="text-[11px] xl:text-xs font-bold text-slate-600 dark:text-slate-300 xl:text-[#0A0E1A] xl:dark:text-slate-200 whitespace-nowrap">
                Checked By.
              </label>
              <div className="w-full xl:w-52">
                <ThemeSelectDropdown
                  value={checkedBy}
                  onChange={setCheckedBy}
                  options={staffOptions}
                  placeholder="Select ..."
                  className="w-full"
                  buttonClassName="w-full h-10 sm:h-11 text-xs rounded-2xl"
                  menuClassName="w-full min-w-[240px]"
                  usePortal
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="inline-flex w-full md:w-auto md:self-end xl:self-auto justify-center h-11 items-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] px-6 text-sm font-bold text-[#0A0E1A] shadow-sm disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : isEdit ? "Update" : "Save"}
          </button>
        </div>
      </section>

      {/* Taka & Basket Details Modal */}
      {detailModalIdx !== null && items[detailModalIdx] && (
        <MrnTakaBasketModal
          isOpen
          materialName={
            items[detailModalIdx].materialName || items[detailModalIdx].sku || "Material"
          }
          basketOptions={meta.baskets || []}
          initialTakas={items[detailModalIdx].takaDetails || []}
          initialBaskets={items[detailModalIdx].basketDetails || []}
          initialBasketEnabled={Boolean(items[detailModalIdx].basketEnabled)}
          onClose={() => setDetailModalIdx(null)}
          onSave={handleSaveDetailModal}
        />
      )}

      {/* Ledger Book Modal */}
      {ledgerModalOpen && (
        <LedgerBookModal
          isOpen={ledgerModalOpen}
          onClose={() => setLedgerModalOpen(false)}
          onPartyCreated={(created) => {
            setLedgerModalOpen(false);
            setSelectedParty({
              id: created.id,
              partyName: created.partyName,
              phone: created.phone || undefined,
              gstNumber:
                (created as any).gstNumber || (created as any).gstin || undefined,
              addressLine1: created.addressLine1 || undefined,
              city: created.city || undefined,
              state: created.state || undefined,
            });
            materialOrderService.getParties().then(setParties).catch(() => {});
          }}
        />
      )}
    </div>
  );
}
