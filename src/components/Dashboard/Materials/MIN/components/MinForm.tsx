"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Barcode,
  ClipboardCheck,
  Eye,
  List,
  Plus,
  RefreshCw,
  Save,
  Trash2,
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
  MaterialIssueNote,
  MaterialIssueNoteItem,
  MinAssessmentDetail,
  MinLotDetail,
  MinMetaData,
  MinTakaEntry,
} from "../types/min.types";
import { minService } from "../services/min.service";
import TakaIssueModal from "./TakaIssueModal";
import PacketsDetailsModal from "./PacketsDetailsModal";
import StockAssessmentModal from "./StockAssessmentModal";

interface MinFormProps {
  minToEdit?: MaterialIssueNote | null;
  onBack: () => void;
  onSaved: () => void;
}

function getTodayStr() {
  return new Date().toISOString().split("T")[0];
}

function generateRandomLotNo() {
  const num = Math.floor(1000 + Math.random() * 90000);
  return `LT${String(num).padStart(5, "0")}`;
}

function createEmptyItem(itemNo: number): MaterialIssueNoteItem {
  return {
    itemNo,
    materialId: null,
    sku: "",
    materialName: "",
    unit: "Kg",
    realStock: 0,
    availableStock: 0,
    partyAvailableStock: 0,
    orderQty: 0,
    issueQty: 0,
    rate: 0,
    width: "",
    gsm: "",
    isAlter: false,
    amount: 0,
    takaDetails: [],
    assessment: undefined,
  };
}

export default function MinForm({ minToEdit, onBack, onSaved }: MinFormProps) {
  const isEdit = Boolean(minToEdit?.id);
  const todayStr = getTodayStr();

  const [minNo, setMinNo] = useState(minToEdit?.minNo || "");
  const [issueDate, setIssueDate] = useState(
    minToEdit?.issueDate ? minToEdit.issueDate.split("T")[0] : todayStr
  );
  const [department, setDepartment] = useState(minToEdit?.department || "");
  const [selectedLots, setSelectedLots] = useState<MinLotDetail[]>(() =>
    Array.isArray(minToEdit?.lotDetails) && minToEdit.lotDetails.length > 0
      ? minToEdit.lotDetails
      : []
  );
  const [refNo, setRefNo] = useState(minToEdit?.refNo || "");
  const [refMaster, setRefMaster] = useState(minToEdit?.refMaster || "");
  const [mioNo, setMioNo] = useState(minToEdit?.mioNo || "");

  const [preparedBy] = useState(minToEdit?.preparedBy || getCurrentUserName() || "TOPLOT CK");
  const [issuedBy, setIssuedBy] = useState(minToEdit?.issuedBy || "");
  const [checkedBy, setCheckedBy] = useState(minToEdit?.checkedBy || "");

  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [selectedParty, setSelectedParty] = useState<MaterialOrderParty | null>(
    minToEdit?.party
      ? {
        id: minToEdit.party.id,
        partyName: minToEdit.party.partyName,
        phone: minToEdit.party.phone || "",
        addressLine1: minToEdit.party.addressLine1 || "",
        city: minToEdit.party.city || "",
        state: minToEdit.party.state || "",
        gstNumber: minToEdit.party.gstin || "",
      }
      : minToEdit?.partyName
        ? {
          id: minToEdit.partyId || "",
          partyName: minToEdit.partyName,
          phone: minToEdit.partyMobile || "",
          addressLine1: minToEdit.partyAddress || "",
          gstNumber: minToEdit.partyGst || "",
        }
        : null
  );

  const [items, setItems] = useState<MaterialIssueNoteItem[]>(() =>
    minToEdit?.items && minToEdit.items.length > 0
      ? minToEdit.items.map((it, idx) => ({ ...it, itemNo: idx + 1 }))
      : []
  );
  const [itemPage, setItemPage] = useState(1);
  const [itemLimit, setItemLimit] = useState(10);
  const [scanBarcode, setScanBarcode] = useState("");

  const [meta, setMeta] = useState<MinMetaData>({
    departments: [],
    baskets: [],
    lots: [],
    staffUsers: [],
  });
  const [parties, setParties] = useState<MaterialOrderParty[]>([]);
  const [materials, setMaterials] = useState<MaterialCatalogOption[]>([]);
  const [availableTakasBySku, setAvailableTakasBySku] = useState<
    Record<string, MinTakaEntry[]>
  >({});

  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [takaModalIdx, setTakaModalIdx] = useState<number | null>(null);
  const [assessmentModalIdx, setAssessmentModalIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) {
      minService.getNextMinNo().then(setMinNo).catch(() => { });
      const timer = setTimeout(() => setPartyDrawerOpen(true), 150);
      return () => clearTimeout(timer);
    }
  }, [isEdit]);

  useEffect(() => {
    minService
      .getMeta()
      .then((m) => {
        setMeta(m);
        if (Array.isArray(m.variantMaterials)) {
          setMaterials(m.variantMaterials);
        }
      })
      .catch(() => {});
    materialOrderService.getParties().then(setParties).catch(() => {});
  }, []);

  const departmentOptions = useMemo<ThemeSelectOption[]>(
    () => meta.departments.map((d) => ({ value: d, label: d })),
    [meta.departments]
  );

  const staffOptions = useMemo<ThemeSelectOption[]>(() => {
    return meta.staffUsers.map((u) => {
      const depts =
        Array.isArray(u.departments) && u.departments.length > 0
          ? u.departments.join(", ")
          : u.department || "";
      return {
        value: u.fullName,
        label: depts ? `${u.fullName} (${depts})` : u.fullName,
      };
    });
  }, [meta.staffUsers]);

  const partySelectOptions = useMemo<SelectOption[]>(
    () =>
      parties.map((p) => ({
        value: p.id,
        label: p.partyName,
      })),
    [parties]
  );

  const lotSelectOptions = useMemo<ThemeSelectOption[]>(
    () =>
      meta.lots.map((l) => ({
        value: l.lotNo,
        label: `${l.lotNo}${l.productSku ? ` (${l.productSku})` : ""}`,
      })),
    [meta.lots]
  );

  const filteredItemsWithIdx = useMemo(() => {
    return items.map((item, idx) => ({ item, realIdx: idx }));
  }, [items]);

  const pagedItems = useMemo(() => {
    const start = (itemPage - 1) * itemLimit;
    return filteredItemsWithIdx.slice(start, start + itemLimit);
  }, [filteredItemsWithIdx, itemPage, itemLimit]);

  const totalIssueQty = useMemo(
    () =>
      Math.round(items.reduce((s, it) => s + (Number(it.issueQty) || 0), 0) * 100) / 100,
    [items]
  );

  const totalAmount = useMemo(
    () =>
      Math.round(items.reduce((s, it) => s + (Number(it.amount) || 0), 0) * 100) / 100,
    [items]
  );

  const handleAddRow = () => {
    setItems((prev) => {
      const next = [...prev, createEmptyItem(prev.length + 1)];
      const newTotalPages = Math.max(1, Math.ceil(next.length / itemLimit));
      setItemPage(newTotalPages);
      return next;
    });
  };

  const handleRemoveRow = (idx: number) => {
    setItems((prev) =>
      prev.filter((_, i) => i !== idx).map((it, i) => ({ ...it, itemNo: i + 1 }))
    );
  };

  const handleSelectMaterial = async (idx: number, mat: MaterialCatalogOption | null) => {
    if (!mat) return;
    const skuVal = mat.sku || mat.masterSku || mat.materialName || "";
    const rate = Number(mat.materialCost || 0);
    setItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
            ...row,
            materialId: mat.id,
            sku: skuVal,
            materialName: mat.materialName || skuVal,
            unit: mat.unit || "Kg",
            rate,
            amount: Math.round((Number(row.issueQty) || 0) * rate * 100) / 100,
          }
          : row
      )
    );

    if (!skuVal) return;
    try {
      const stockInfo = await minService.getStockAndTakas(skuVal, minToEdit?.id);
      setAvailableTakasBySku((prev) => ({
        ...prev,
        [skuVal]: stockInfo.availableTakas || [],
      }));
      setItems((prev) =>
        prev.map((row, i) =>
          i === idx
            ? {
              ...row,
              realStock: stockInfo.realStock,
              availableStock: stockInfo.availableStock,
              partyAvailableStock: stockInfo.partyAvailableStock,
            }
            : row
        )
      );
    } catch {
      // ignore stock fetch error
    }
  };

  const handleOpenTakaModal = async (idx: number) => {
    const row = items[idx];
    if (!row?.sku) {
      toast.error("Please select a Material Name first.");
      return;
    }
    if (!availableTakasBySku[row.sku]) {
      try {
        const stockInfo = await minService.getStockAndTakas(row.sku, minToEdit?.id);
        setAvailableTakasBySku((prev) => ({
          ...prev,
          [row.sku]: stockInfo.availableTakas || [],
        }));
      } catch {
        // ignore
      }
    }
    setTakaModalIdx(idx);
  };

  const handleSaveTakaModal = (selectedTakas: MinTakaEntry[], issueQtySum: number) => {
    if (takaModalIdx === null) return;
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== takaModalIdx) return row;
        const rate = Number(row.rate) || 0;
        const amount = Math.round(issueQtySum * rate * 100) / 100;
        return {
          ...row,
          takaDetails: selectedTakas,
          issueQty: issueQtySum,
          amount,
        };
      })
    );
    setTakaModalIdx(null);
  };

  const handleSaveAssessment = (assessment: MinAssessmentDetail) => {
    if (assessmentModalIdx === null) return;
    setItems((prev) =>
      prev.map((row, i) => (i === assessmentModalIdx ? { ...row, assessment } : row))
    );
    setAssessmentModalIdx(null);
  };

  const handleScanBarcodeEnter = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = scanBarcode.trim().toLowerCase();
    if (!q) return;

    const matchedMat = materials.find(
      (m) =>
        (m.sku || "").toLowerCase() === q ||
        (m.masterSku || "").toLowerCase() === q ||
        (m.materialName || "").toLowerCase() === q
    );
    if (matchedMat) {
      const newIdx = items.length;
      setItems((prev) => [...prev, createEmptyItem(prev.length + 1)]);
      setScanBarcode("");
      await handleSelectMaterial(newIdx, matchedMat);
      toast.success(`Added ${matchedMat.materialName}`);
    } else {
      toast.error(`No material found for "${scanBarcode.trim()}"`);
    }
  };

  const handleSubmit = async () => {
    if (!isEdit && (!selectedParty || !selectedParty.partyName?.trim())) {
      toast.error("Please select a Party Name before creating.");
      setPartyDrawerOpen(true);
      return;
    }

    const validItems = items.filter((it) => it.sku.trim() !== "");
    if (validItems.length === 0) {
      toast.error("Please add at least one material row.");
      return;
    }

    try {
      setSaving(true);
      const lotsToSave =
        !isEdit && selectedLots.length === 0
          ? [{ lotNo: generateRandomLotNo() }]
          : selectedLots;
      const payload = {
        minNo,
        issueDate,
        department,
        lotDetails: lotsToSave,
        refNo,
        refMaster,
        mioNo,
        partyId: selectedParty?.id || null,
        partyName: selectedParty?.partyName || null,
        partyMobile: selectedParty?.phone || null,
        partyAddress:
          [selectedParty?.addressLine1, selectedParty?.city, selectedParty?.state]
            .filter(Boolean)
            .join(", ") || null,
        partyGst: selectedParty?.gstNumber || null,
        preparedBy,
        issuedBy,
        checkedBy,
        items: validItems.map((it, idx) => ({
          ...it,
          itemNo: idx + 1,
          assessment: {
            availableStock: it.assessment?.availableStock ?? it.availableStock ?? 0,
            partyRealStock: it.assessment?.partyRealStock ?? 0,
            surplusShort: it.assessment?.surplusShort ?? 0,
            remark: it.assessment?.remark ?? "",
            ...(it.width ? { width: it.width } : {}),
            ...(it.gsm ? { gsm: it.gsm } : {}),
            ...(it.isAlter ? { isAlter: it.isAlter } : {}),
          },
        })),
      };

      if (isEdit && minToEdit?.id) {
        await minService.updateMin(minToEdit.id, payload);
        toast.success("Material Issue Note updated successfully.");
      } else {
        await minService.createMin(payload);
        toast.success("Material Issue Note created successfully.");
      }
      onSaved();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Material Issue Note");
    } finally {
      setSaving(false);
    }
  };

  const thClass =
    "py-2.5 sm:py-3 px-2 border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0";
  const tdClass =
    "py-2 px-2 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0 align-middle";

  return (
    <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden">
      {/* 1. Top Header Card matching SalesOrderCreateForm & UI.md */}
      <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <ClipboardCheck className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                MIN [ Material Issue Note ]
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Manage Material Issue Note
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
              {minNo || "MIN/2026-2027/1"}
            </div>

            <div className="w-full sm:w-36">
              <DatePicker
                allowInput
                value={issueDate}
                onChange={(_, dateStr) => setIssueDate(dateStr || todayStr)}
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
              <span>{saving ? "Saving..." : isEdit ? "Update" : "Create"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Meta Bar */}
      <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
        {/* Mobile & Tablet (< lg) Header Row */}
        <div className="flex items-center justify-between gap-2 mb-3 lg:hidden">
          <h2 className="text-sm font-bold text-[#0A0E1A] dark:text-white">
            Issue details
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
          <div className="grid grid-cols-2 md:grid-cols-3 lg:flex lg:flex-wrap lg:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
            <div className="col-span-2 md:col-span-1 flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2 w-full lg:w-auto">
              <label className="text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 lg:text-[#0A0E1A] lg:dark:text-slate-200 whitespace-nowrap">
                Department
              </label>
              <div className="w-full lg:w-auto lg:min-w-[180px]">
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

            <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2 w-full lg:w-auto">
              <label className="text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 lg:text-[#0A0E1A] lg:dark:text-slate-200 whitespace-nowrap">
                Lots
              </label>
              <span className="w-full lg:w-auto inline-flex h-10 sm:h-11 items-center px-3.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] font-mono text-xs font-bold text-[#B88728] dark:text-[#E8C16D] select-all truncate">
                {selectedLots.length > 0
                  ? selectedLots.map((l) => l.lotNo).join(", ")
                  : "No lots"}
              </span>
            </div>

            <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2 w-full lg:w-auto">
              <label className="text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 lg:text-[#0A0E1A] lg:dark:text-slate-200 whitespace-nowrap">
                Ref. No.
              </label>
              <input aria-label="Ref. No."
                type="text"
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                placeholder="Reference No."
                className="w-full lg:w-36 h-10 sm:h-11 px-3.5 text-xs font-medium rounded-2xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D]"
              />
            </div>

            <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2 w-full lg:w-auto">
              <label className="text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 lg:text-[#0A0E1A] lg:dark:text-slate-200 whitespace-nowrap">
                Ref. Master.
              </label>
              <input aria-label="Ref. Master."
                type="text"
                value={refMaster}
                onChange={(e) => setRefMaster(e.target.value)}
                placeholder="-"
                className="w-full lg:w-28 h-10 sm:h-11 px-3.5 text-xs font-medium rounded-2xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D]"
              />
            </div>

            <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2 w-full lg:w-auto">
              <label className="text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 lg:text-[#0A0E1A] lg:dark:text-slate-200 whitespace-nowrap">
                MIO No.
              </label>
              <input aria-label="MIO No."
                type="text"
                value={mioNo}
                onChange={(e) => setMioNo(e.target.value)}
                placeholder="MIO No."
                className="w-full lg:w-32 h-10 sm:h-11 px-3.5 text-xs font-medium rounded-2xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D]"
              />
            </div>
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

      {/* Main Content Area (Mobile/Tablet Card List + Desktop Table + slide-over Party Details drawer) */}
      <div className="relative flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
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
              No data available. Click &ldquo;+ Add&rdquo; below to add materials.
            </div>
          ) : (
            pagedItems.map(({ item: row, realIdx }) => {
              const unitLabel = (row.unit || "KG").toUpperCase();
              const rowWidth = row.width ?? (row.assessment as any)?.width ?? "";
              const rowGsm = row.gsm ?? (row.assessment as any)?.gsm ?? "";
              const rowAlter = row.isAlter ?? (row.assessment as any)?.isAlter ?? false;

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
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === realIdx
                                ? { ...it, sku: skuText, materialName: skuText }
                                : it
                            )
                          );
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(realIdx)}
                      title="Delete row"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Row 2: Stock Info (2 cols on mobile, 4 cols on tablet) */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-x-3 gap-y-2 pb-2.5 border-b border-[#F0EAE0] dark:border-white/[0.06] text-xs">
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        Real stock
                      </div>
                      <div className="font-mono font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                        {Number(row.realStock || 0)}{" "}
                        <span className="text-[10px] font-semibold text-slate-400">{unitLabel}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        Available stock
                      </div>
                      <div className="font-mono font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                        {Number(row.availableStock || 0)}{" "}
                        <span className="text-[10px] font-semibold text-slate-400">{unitLabel}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        Party available
                      </div>
                      <div className="font-mono font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                        {Number(row.partyAvailableStock || 0)}{" "}
                        <span className="text-[10px] font-semibold text-slate-400">{unitLabel}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        Order qty
                      </div>
                      <div className="font-mono font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                        {Number(row.orderQty || 0).toFixed(2)}{" "}
                        <span className="text-[10px] font-semibold text-slate-400">{row.unit || "Kg"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Row 3: Quantity, Rate, Width, GSM (2x2 on mobile, 4 cols on tablet) */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Quantity
                      </label>
                      <input
                        aria-label="Quantity"
                        type="number"
                        step="0.01"
                        value={row.issueQty || ""}
                        onChange={(e) => {
                          const qty = Number(e.target.value) || 0;
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === realIdx
                                ? {
                                    ...it,
                                    issueQty: qty,
                                    amount:
                                      Math.round(qty * (Number(it.rate) || 0) * 100) / 100,
                                  }
                                : it
                            )
                          );
                        }}
                        placeholder="0"
                        className="w-full h-10 px-3 text-left font-mono font-bold text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Rate
                      </label>
                      <input
                        aria-label="Rate"
                        type="number"
                        step="0.01"
                        value={row.rate || ""}
                        onChange={(e) => {
                          const rate = Number(e.target.value) || 0;
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === realIdx
                                ? {
                                    ...it,
                                    rate,
                                    amount:
                                      Math.round((Number(it.issueQty) || 0) * rate * 100) / 100,
                                  }
                                : it
                            )
                          );
                        }}
                        placeholder="0"
                        className="w-full h-10 px-3 text-left font-mono text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Width
                      </label>
                      <input
                        aria-label="Width"
                        type="text"
                        value={rowWidth}
                        onChange={(e) => {
                          const val = e.target.value;
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === realIdx ? { ...it, width: val } : it
                            )
                          );
                        }}
                        placeholder="0"
                        className="w-full h-10 px-3 text-left font-mono text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        GSM
                      </label>
                      <input
                        aria-label="GSM"
                        type="text"
                        value={rowGsm}
                        onChange={(e) => {
                          const val = e.target.value;
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === realIdx ? { ...it, gsm: val } : it
                            )
                          );
                        }}
                        placeholder="0"
                        className="w-full h-10 px-3 text-left font-mono text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Row 4: Detail, Assess, Alter (equal 3-col on mobile, right-aligned on tablet) */}
                  <div className="grid grid-cols-3 md:flex md:items-center md:justify-end gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleOpenTakaModal(realIdx)}
                      className={`inline-flex h-9 md:px-3.5 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${(row.takaDetails?.length || 0) > 0
                        ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                        : "border-rose-300 dark:border-rose-500/40 bg-rose-50/60 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400"
                        }`}
                    >
                      <List className="w-3.5 h-3.5 shrink-0" />
                      <span>Detail</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!row.sku) {
                          toast.error("Please select a Material Name first.");
                          return;
                        }
                        setAssessmentModalIdx(realIdx);
                      }}
                      className={`inline-flex h-9 md:px-3.5 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${row.assessment
                        ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                        : "border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:bg-[#FEFAEE] dark:hover:bg-[#131B2E]"
                        }`}
                    >
                      <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Assess</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setItems((prev) =>
                          prev.map((it, i) =>
                            i === realIdx ? { ...it, isAlter: !rowAlter } : it
                          )
                        );
                      }}
                      className={`inline-flex h-9 md:px-3.5 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${rowAlter
                        ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                        : "border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:bg-[#FEFAEE] dark:hover:bg-[#131B2E]"
                        }`}
                    >
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                      <span>Alter</span>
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
 <th className={`${thClass} min-w-[160px]`}>Material Name.</th>
 <th className={`${thClass} text-left`}>Real Stock.</th>
 <th className={`${thClass} text-left`}>Available Stock.</th>
 <th className={`${thClass} text-left`}>Party Available Stock.</th>
 <th className={`${thClass} text-left w-20`}>Order Qty.</th>
 <th className={`${thClass} text-left w-16`}>Detail.</th>
 <th className={`${thClass} text-left w-20`}>Assessment.</th>
 <th className={`${thClass} text-left w-20`}>Quantity.</th>
 <th className={`${thClass} text-left w-20`}>Rate.</th>
 <th className={`${thClass} text-left w-16`}>Width.</th>
 <th className={`${thClass} text-left w-16`}>GSM.</th>
 <th className={`${thClass} text-left w-14`}>Alter.</th>
 <th className={`${thClass} text-left w-12`} />
 </tr>
 </thead>
            <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-16 text-center text-slate-400">
                    No data available. Click &ldquo;+ Add&rdquo; below to add materials.
                  </td>
                </tr>
              ) : (
                pagedItems.map(({ item: row, realIdx }) => {
                  const unitLabel = (row.unit || "KG").toUpperCase();
                  const rowWidth = row.width ?? (row.assessment as any)?.width ?? "";
                  const rowGsm = row.gsm ?? (row.assessment as any)?.gsm ?? "";
                  const rowAlter = row.isAlter ?? (row.assessment as any)?.isAlter ?? false;
                  return (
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
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === realIdx
                                  ? { ...it, sku: skuText, materialName: skuText }
                                  : it
                              )
                            );
                          }}
                        />
                      </td>
                      <td className={`${tdClass} text-left font-mono`}>
                        <div className="font-bold text-[#0A0E1A] dark:text-white">
                          {Number(row.realStock || 0)}
                        </div>
                        <div className="text-[10px] text-slate-400">{unitLabel}</div>
                      </td>
                      <td className={`${tdClass} text-left font-mono`}>
                        <div className="font-bold text-[#0A0E1A] dark:text-white">
                          {Number(row.availableStock || 0)}
                        </div>
                        <div className="text-[10px] text-slate-400">{unitLabel}</div>
                      </td>
                      <td className={`${tdClass} text-left font-mono`}>
                        <div className="font-bold text-[#0A0E1A] dark:text-white">
                          {Number(row.partyAvailableStock || 0)}
                        </div>
                        <div className="text-[10px] text-slate-400">{unitLabel}</div>
                      </td>
                      <td className={`${tdClass} text-left font-mono font-semibold text-[#0A0E1A] dark:text-slate-100 whitespace-nowrap`}>
                        {Number(row.orderQty || 0).toFixed(2)} {row.unit || "Kg"}
                      </td>
                      <td className={`${tdClass} text-left`}>
                        <button
                          type="button"
                          onClick={() => handleOpenTakaModal(realIdx)}
                          title="Taka Details"
                          className={`inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border cursor-pointer transition-colors ${(row.takaDetails?.length || 0) > 0
                            ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                            : "border-rose-300 dark:border-rose-500/40 bg-rose-50/60 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400"
                            }`}
                        >
                          <List className="w-4 h-4" />
                        </button>
                      </td>
                      <td className={`${tdClass} text-left`}>
                        <button
                          type="button"
                          onClick={() => {
                            if (!row.sku) {
                              toast.error("Please select a Material Name first.");
                              return;
                            }
                            setAssessmentModalIdx(realIdx);
                          }}
                          title="Stock Assessment"
                          className={`inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border cursor-pointer transition-colors ${row.assessment
                            ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                            : "border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:bg-[#FEFAEE] dark:hover:bg-[#131B2E]"
                            }`}
                        >
                          <ClipboardCheck className="w-4 h-4" />
                        </button>
                      </td>
                      <td className={tdClass}>
                        <input aria-label="0"
                          type="number"
                          step="0.01"
                          value={row.issueQty || ""}
                          onChange={(e) => {
                            const qty = Number(e.target.value) || 0;
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === realIdx
                                  ? {
                                    ...it,
                                    issueQty: qty,
                                    amount:
                                      Math.round(qty * (Number(it.rate) || 0) * 100) /
                                      100,
                                  }
                                  : it
                              )
                            );
                          }}
                          placeholder="0"
                          className="w-20 h-10 sm:h-11 px-2 text-left font-mono font-bold text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                        />
                      </td>
                      <td className={tdClass}>
                        <input aria-label="0"
                          type="number"
                          step="0.01"
                          value={row.rate || ""}
                          onChange={(e) => {
                            const rate = Number(e.target.value) || 0;
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === realIdx
                                  ? {
                                    ...it,
                                    rate,
                                    amount:
                                      Math.round((Number(it.issueQty) || 0) * rate * 100) /
                                      100,
                                  }
                                  : it
                              )
                            );
                          }}
                          placeholder="0"
                          className="w-20 h-10 sm:h-11 px-2 text-left font-mono text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                        />
                      </td>
                      <td className={tdClass}>
                        <input aria-label="0"
                          type="text"
                          value={rowWidth}
                          onChange={(e) => {
                            const val = e.target.value;
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === realIdx ? { ...it, width: val } : it
                              )
                            );
                          }}
                          placeholder="0"
                          className="w-16 h-10 sm:h-11 px-2 text-left font-mono text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                        />
                      </td>
                      <td className={tdClass}>
                        <input aria-label="0"
                          type="text"
                          value={rowGsm}
                          onChange={(e) => {
                            const val = e.target.value;
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === realIdx ? { ...it, gsm: val } : it
                              )
                            );
                          }}
                          placeholder="0"
                          className="w-16 h-10 sm:h-11 px-2 text-left font-mono text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                        />
                      </td>
                      <td className={`${tdClass} text-left`}>
                        <button
                          type="button"
                          onClick={() => {
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === realIdx ? { ...it, isAlter: !rowAlter } : it
                              )
                            );
                          }}
                          title="Toggle Alter"
                          className={`inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border cursor-pointer transition-colors ${rowAlter
                            ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                            : "border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-slate-500 dark:text-slate-300 hover:bg-[#FEFAEE] dark:hover:bg-[#131B2E]"
                            }`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </td>
                      <td className={`${tdClass} text-left`}>
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(realIdx)}
                          title="Delete row"
                          className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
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

        {/* Add Row + Global Search + Totals Summary */}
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
                {totalIssueQty.toFixed(2)}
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
          className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-[#080B11] px-4 py-2.5 dark:border-white/[0.08]"
          onPageChange={setItemPage}
          onLimitChange={(l) => {
            setItemLimit(l);
            setItemPage(1);
          }}
        />

        {/* Slide-over Party Details Drawer */}
        <div
          className={`absolute inset-0 z-30 bg-black/40 backdrop-blur-[1px] transition-opacity duration-200 ${partyDrawerOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
            }`}
          onClick={() => setPartyDrawerOpen(false)}
        />
        <div
          className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-md sm:max-w-lg bg-white dark:bg-[#0B0E14] border-l border-[#E7E0D2] dark:border-white/[0.08] shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out ${partyDrawerOpen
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
                      partySelectOptions.find((o) => o.value === selectedParty?.id) || null
                    }
                    onChange={(opt: any) => {
                      const found = parties.find((p) => p.id === opt?.value) || null;
                      setSelectedParty(found);
                    }}
                    placeholder="Select Party..."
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
                  <div className="mt-0.5 text-xs font-bold font-mono text-[#0A0E1A] dark:text-white truncate">
                    {selectedParty?.phone || "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-400">
                    Address
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-[#0A0E1A] dark:text-slate-200 truncate">
                    {[selectedParty?.addressLine1, selectedParty?.city, selectedParty?.state]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-400">
                    GST
                  </div>
                  <div className="mt-0.5 text-xs font-bold font-mono text-[#0A0E1A] dark:text-white truncate">
                    {selectedParty?.gstNumber || "—"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end px-5 sm:px-6 py-3.5 border-t border-[#E7E0D2] dark:border-white/[0.08] shrink-0">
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

      {/* Bottom Footer Bar */}
      <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:flex xl:flex-wrap xl:items-center gap-2.5 sm:gap-4 flex-1">
            {/* Prepared By - Disabled, NOT blurred, completely readable */}
            <div className="col-span-2 md:col-span-1 flex flex-col items-start gap-1.5 xl:flex-row xl:items-center xl:gap-2.5 w-full xl:w-auto">
              <label className="text-[11px] xl:text-xs font-bold text-slate-600 dark:text-slate-300 xl:text-[#0A0E1A] xl:dark:text-slate-200 whitespace-nowrap">
                Prepared By.
              </label>
              <input aria-label="Prepared By."
                type="text"
                value={preparedBy}
                disabled
                readOnly
                className="h-10 sm:h-11 w-full xl:w-44 px-3.5 text-xs font-bold rounded-2xl bg-[#F7F5F0] dark:bg-[#131B2E] border border-[#E7E0D2] dark:border-white/[0.12] text-[#0A0E1A] dark:text-slate-100 cursor-not-allowed select-text"
              />
            </div>

            {/* Issue By */}
            <div className="flex flex-col items-start gap-1.5 xl:flex-row xl:items-center xl:gap-2.5 w-full xl:w-auto">
              <label className="text-[11px] xl:text-xs font-bold text-slate-600 dark:text-slate-300 xl:text-[#0A0E1A] xl:dark:text-slate-200 whitespace-nowrap">
                Issue By
              </label>
              <div className="w-full xl:w-52">
                <ThemeSelectDropdown
                  value={issuedBy}
                  onChange={setIssuedBy}
                  options={staffOptions}
                  placeholder="Select ..."
                  className="w-full"
                  buttonClassName="w-full h-10 sm:h-11 text-xs rounded-2xl"
                  menuClassName="w-full min-w-[240px]"
                  usePortal
                />
              </div>
            </div>

            {/* Checked By */}
            <div className="flex flex-col items-start gap-1.5 xl:flex-row xl:items-center xl:gap-2.5 w-full xl:w-auto">
              <label className="text-[11px] xl:text-xs font-bold text-slate-600 dark:text-slate-300 xl:text-[#0A0E1A] xl:dark:text-slate-200 whitespace-nowrap">
                Checked By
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
            {saving ? "Saving..." : isEdit ? "Update" : "Create"}
          </button>
        </div>
      </section>

      {/* Modals */}
      {takaModalIdx !== null && items[takaModalIdx] && (() => {
        const activeRow = items[takaModalIdx];
        const unitLower = (activeRow.unit || "").trim().toLowerCase();
        const isPacketUnit = ["pcs", "pc", "packet", "packets", "pkt", "box", "pair", "doz"].includes(
          unitLower
        );
        return !isEdit && isPacketUnit ? (
          <PacketsDetailsModal
            isOpen
            materialName={activeRow.materialName || activeRow.sku}
            unit={activeRow.unit || "Pcs"}
            defaultRate={activeRow.rate || 0}
            availableTakas={availableTakasBySku[activeRow.sku] || []}
            basketOptions={meta.baskets}
            initialSelectedEntries={activeRow.takaDetails || []}
            onClose={() => setTakaModalIdx(null)}
            onSave={handleSaveTakaModal}
          />
        ) : (
          <TakaIssueModal
            isOpen
            minNo={minNo}
            materialName={activeRow.materialName || activeRow.sku}
            unit={activeRow.unit || "Kg"}
            issueDate={issueDate}
            orderQty={activeRow.orderQty || 0}
            availableTakas={availableTakasBySku[activeRow.sku] || []}
            basketOptions={meta.baskets}
            initialSelectedTakas={activeRow.takaDetails || []}
            onClose={() => setTakaModalIdx(null)}
            onSave={handleSaveTakaModal}
          />
        );
      })()}

      {assessmentModalIdx !== null && items[assessmentModalIdx] && (
        <StockAssessmentModal
          isOpen
          issueDate={issueDate}
          refNo={refNo}
          materialName={
            items[assessmentModalIdx].materialName || items[assessmentModalIdx].sku
          }
          partyName={selectedParty?.partyName || "-"}
          unit={items[assessmentModalIdx].unit || "Kg"}
          availableStock={items[assessmentModalIdx].availableStock || 0}
          initialAssessment={items[assessmentModalIdx].assessment}
          onClose={() => setAssessmentModalIdx(null)}
          onSave={handleSaveAssessment}
        />
      )}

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
            materialOrderService.getParties().then(setParties).catch(() => { });
          }}
        />
      )}
    </div>
  );
}
