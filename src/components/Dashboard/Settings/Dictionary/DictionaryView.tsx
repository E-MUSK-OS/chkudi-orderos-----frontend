"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Eye, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import { showDeleteConfirmation } from "@/utils/deleteConfirmation";
import {
  DictionaryEntry,
  DictionaryEntryType,
  dictionaryService,
} from "./services/dictionary.service";

const TAB_LABELS: { type: DictionaryEntryType; label: string }[] = [
  { type: "PINCODE_STATE", label: "Pincode & State" },
  { type: "MARKETPLACE_PREFIX", label: "Invoice Prefix" },
  { type: "AMAZON_PAYMENT_DESC", label: "Amazon Payment Desc." },
  { type: "MARKETPLACE_COMMISSION_PARTICULAR", label: "Commission Particular" },
  { type: "OC_MARKETPLACE_STATE", label: "OC Marketplace States" },
  { type: "CATEGORY_HSN", label: "Category HSN" },
];

export default function DictionaryView() {
  const [loading, setLoading] = useState(true);
  const [savingType, setSavingType] = useState<DictionaryEntryType | null>(null);

  const [entries, setEntries] = useState<DictionaryEntry[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [marketplaces, setMarketplaces] = useState<string[]>([]);
  const [amazonFeeTypes, setAmazonFeeTypes] = useState<string[]>([
    "Marketplace Fees (Commission)",
    "Shipping Charge",
    "PG Charge",
    "Other Charge",
    "Fullfillment Charge",
    "Tax Amount",
  ]);

  // 1. Pincode with State
  const [pincode, setPincode] = useState("");
  const [pincodeError, setPincodeError] = useState("");
  const [pincodeState, setPincodeState] = useState("");

  // 2. Marketplace Invoice Prefix
  const [prefixMarketplace, setPrefixMarketplace] = useState("");
  const [invoicePrefix, setInvoicePrefix] = useState("");

  // 3. Amazon Payment Description
  const [amazonFeeType, setAmazonFeeType] = useState("Marketplace Fees (Commission)");
  const [paymentDescription, setPaymentDescription] = useState("");

  // 4. Marketplace Commission Invoice Particular
  const [commMarketplace, setCommMarketplace] = useState("");
  const [particulars, setParticulars] = useState("");
  const [hsnCode, setHsnCode] = useState("");
  const [gstRate, setGstRate] = useState("");

  // 5. OCMarketplaceStates
  const [ocMarketplaceState, setOcMarketplaceState] = useState("");
  const [ocMappedState, setOcMappedState] = useState("");

  // 6. Category HSN
  const [categoryName, setCategoryName] = useState("");
  const [categoryHsnCode, setCategoryHsnCode] = useState("");

  // View Modal & Bottom Table Tab
  const [viewModalType, setViewModalType] = useState<DictionaryEntryType | null>(null);

  const fetchDictionary = useCallback(async () => {
    try {
      setLoading(true);
      const data = await dictionaryService.getDictionaryData();
      setEntries(data.entries || []);
      setStates(data.states || []);
      setMarketplaces(data.marketplaces || []);
      if (data.amazonFeeTypes?.length) {
        setAmazonFeeTypes(data.amazonFeeTypes);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load dictionary data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDictionary();
  }, [fetchDictionary]);

  const stateOptions: ThemeSelectOption[] = useMemo(
    () => states.map((s) => ({ value: s, label: s })),
    [states]
  );

  const marketplaceOptions: ThemeSelectOption[] = useMemo(
    () => marketplaces.map((m) => ({ value: m, label: m })),
    [marketplaces]
  );

  const amazonFeeOptions: ThemeSelectOption[] = useMemo(
    () => amazonFeeTypes.map((f) => ({ value: f, label: f })),
    [amazonFeeTypes]
  );

  const handleSave = async (
    type: DictionaryEntryType,
    payload: { key1: string; value1: string; value2?: string; numericValue?: number },
    onSuccess: () => void
  ) => {
    if (
      type === "PINCODE_STATE" &&
      !/^\d{6}$/.test(payload.key1)
    ) {
      const message = "Pincode must contain exactly 6 digits.";
      setPincodeError(message);
      toast.error(message);
      return;
    }
    if (type === "PINCODE_STATE") setPincodeError("");
    if (!payload.key1.trim() || !payload.value1.trim()) {
      toast.error("Please fill in all required fields.");
      return;
    }
    try {
      setSavingType(type);
      await dictionaryService.saveEntry({ type, ...payload });
      toast.success("Saved successfully.");
      onSuccess();
      await fetchDictionary();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save entry");
    } finally {
      setSavingType(null);
    }
  };

  const handleDelete = async (id: string) => {
    const confirmation = await showDeleteConfirmation({
      title: "Delete Dictionary Entry?",
      text: "Are you sure you want to delete this dictionary entry?",
    });
    if (!confirmation.isConfirmed) return;

    try {
      await dictionaryService.deleteEntry(id);
      setEntries((prev) => prev.filter((e) => e.id !== id));
      toast.success("Entry deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete entry");
    }
  };

  const entriesByType = useMemo(() => {
    const grouped: Record<DictionaryEntryType, DictionaryEntry[]> = {
      PINCODE_STATE: [],
      MARKETPLACE_PREFIX: [],
      AMAZON_PAYMENT_DESC: [],
      MARKETPLACE_COMMISSION_PARTICULAR: [],
      OC_MARKETPLACE_STATE: [],
      CATEGORY_HSN: [],
    };
    for (const e of entries) {
      if (grouped[e.type]) grouped[e.type].push(e);
    }
    return grouped;
  }, [entries]);

  const modalEntries = viewModalType ? entriesByType[viewModalType] || [] : [];

  return (
    <DashboardLayout title="Dictionary">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full min-h-0 lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* Header Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <BookOpen className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                  Dictionary
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Setting / Dictionary
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5 Dictionary Forms Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 shadow-sm space-y-4">
          {/* 1. Add new Pincode with State */}
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] items-start lg:items-center gap-3 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
            <label className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
              1. Add new Pincode with State
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-56">
                <input aria-label="1. Add new Pincode with State"
                  type="text"
                  value={pincode}
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  aria-invalid={Boolean(pincodeError)}
                  aria-describedby={pincodeError ? "pincode-error" : undefined}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (!/^\d*$/.test(value)) {
                      setPincodeError("Pincode can contain digits only.");
                      return;
                    }
                    if (value.length > 6) {
                      setPincodeError("Pincode must contain exactly 6 digits.");
                      return;
                    }
                    setPincode(value);
                    setPincodeError("");
                  }}
                  onBlur={() => {
                    if (pincode && pincode.length !== 6) {
                      setPincodeError("Pincode must contain exactly 6 digits.");
                    }
                  }}
                  placeholder="Pincode"
                  className={`w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D] ${pincodeError ? "border-red-500 dark:border-rose-500" : "border-[#E7E0D2] dark:border-white/[0.1]"}`}
                />
                {pincodeError && (
                  <span
                    id="pincode-error"
                    className="absolute left-0 top-full z-10 mt-1 whitespace-nowrap text-xs text-red-600 dark:text-red-400"
                  >
                    {pincodeError}
                  </span>
                )}
              </div>
              <ThemeSelectDropdown
                value={pincodeState}
                onChange={setPincodeState}
                options={stateOptions}
                placeholder="Select State"
                searchable
                searchPlaceholder="Search state..."
                className="w-full sm:w-56"
                buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
              <button
                type="button"
                disabled={savingType === "PINCODE_STATE"}
                onClick={() =>
                  handleSave(
                    "PINCODE_STATE",
                    { key1: pincode, value1: pincodeState },
                    () => {
                      setPincode("");
                      setPincodeError("");
                      setPincodeState("");
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingType === "PINCODE_STATE" ? "Saving..." : "Save"}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewModalType("PINCODE_STATE")}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              >
                <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>View</span>
              </button>
            </div>
          </div>

          {/* 2. Add Marketplace Invoice Prefix */}
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] items-start lg:items-center gap-3 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
            <label className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
              2. Add Marketplace Invoice Prefix
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <ThemeSelectDropdown
                value={prefixMarketplace}
                onChange={setPrefixMarketplace}
                options={marketplaceOptions}
                placeholder="Select Marketplace"
                searchable
                searchPlaceholder="Search marketplace..."
                className="w-full sm:w-56"
                buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
              <input aria-label="2. Add Marketplace Invoice Prefix"
                type="text"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                placeholder="Invoice Prefix"
                className="w-full sm:w-56 h-10 sm:h-11 px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <button
                type="button"
                disabled={savingType === "MARKETPLACE_PREFIX"}
                onClick={() =>
                  handleSave(
                    "MARKETPLACE_PREFIX",
                    { key1: prefixMarketplace, value1: invoicePrefix },
                    () => {
                      setPrefixMarketplace("");
                      setInvoicePrefix("");
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingType === "MARKETPLACE_PREFIX" ? "Saving..." : "Save"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewModalType("MARKETPLACE_PREFIX")}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              >
                <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>View</span>
              </button>
            </div>
          </div>

          {/* 3. Add Amazon Payment Description. */}
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] items-start lg:items-center gap-3 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
            <label className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
              3. Add Amazon Payment Description.
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <ThemeSelectDropdown
                value={amazonFeeType}
                onChange={setAmazonFeeType}
                options={amazonFeeOptions}
                placeholder="Select Fee Type"
                className="w-full sm:w-56"
                buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
              <input aria-label="3. Add Amazon Payment Description."
                type="text"
                value={paymentDescription}
                onChange={(e) => setPaymentDescription(e.target.value)}
                placeholder="New Payment Description"
                className="w-full sm:w-56 h-10 sm:h-11 px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <button
                type="button"
                disabled={savingType === "AMAZON_PAYMENT_DESC"}
                onClick={() =>
                  handleSave(
                    "AMAZON_PAYMENT_DESC",
                    { key1: amazonFeeType, value1: paymentDescription },
                    () => {
                      setPaymentDescription("");
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingType === "AMAZON_PAYMENT_DESC" ? "Saving..." : "Save"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewModalType("AMAZON_PAYMENT_DESC")}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              >
                <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>View</span>
              </button>
            </div>
          </div>

          {/* 4. Add Marketplace Commission Invoice Particular. */}
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] items-start lg:items-center gap-3 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
            <label className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
              4. Add Marketplace Commission Invoice Particular.
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <ThemeSelectDropdown
                value={commMarketplace}
                onChange={setCommMarketplace}
                options={marketplaceOptions}
                placeholder="Select Marketplace"
                searchable
                searchPlaceholder="Search marketplace..."
                className="w-full sm:w-56"
                buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
              <input aria-label="4. Add Marketplace Commission Invoice Particular."
                type="text"
                value={particulars}
                onChange={(e) => setParticulars(e.target.value)}
                placeholder="Particulars"
                className="w-full sm:w-44 h-10 sm:h-11 px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <input aria-label="4. Add Marketplace Commission Invoice Particular."
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                placeholder="HSN Code"
                className="w-full sm:w-32 h-10 sm:h-11 px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <input aria-label="4. Add Marketplace Commission Invoice Particular."
                type="number"
                min={0}
                step="any"
                value={gstRate}
                onChange={(e) => setGstRate(e.target.value)}
                placeholder="TDS Rate"
                className="w-full sm:w-24 h-10 sm:h-11 px-3 text-right font-mono text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
              <button
                type="button"
                disabled={savingType === "MARKETPLACE_COMMISSION_PARTICULAR"}
                onClick={() =>
                  handleSave(
                    "MARKETPLACE_COMMISSION_PARTICULAR",
                    {
                      key1: commMarketplace,
                      value1: particulars,
                      value2: hsnCode,
                      numericValue: parseFloat(gstRate) || 0,
                    },
                    () => {
                      setCommMarketplace("");
                      setParticulars("");
                      setHsnCode("");
                      setGstRate("0");
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingType === "MARKETPLACE_COMMISSION_PARTICULAR"
                    ? "Saving..."
                    : "Save"}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setViewModalType("MARKETPLACE_COMMISSION_PARTICULAR")
                }
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              >
                <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>View</span>
              </button>
            </div>
          </div>

          {/* 5. Add new OCMarketplaceStates */}
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] items-start lg:items-center gap-3 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
            <label className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
              5. Add new OCMarketplaceStates
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <input aria-label="5. Add new OCMarketplaceStates"
                type="text"
                value={ocMarketplaceState}
                onChange={(e) => setOcMarketplaceState(e.target.value)}
                placeholder="Marketplace State"
                className="w-full sm:w-56 h-10 sm:h-11 px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <ThemeSelectDropdown
                value={ocMappedState}
                onChange={setOcMappedState}
                options={stateOptions}
                placeholder="Select State"
                searchable
                searchPlaceholder="Search state..."
                className="w-full sm:w-56"
                buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
              <button
                type="button"
                disabled={savingType === "OC_MARKETPLACE_STATE"}
                onClick={() =>
                  handleSave(
                    "OC_MARKETPLACE_STATE",
                    { key1: ocMarketplaceState, value1: ocMappedState },
                    () => {
                      setOcMarketplaceState("");
                      setOcMappedState("");
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingType === "OC_MARKETPLACE_STATE" ? "Saving..." : "Save"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewModalType("OC_MARKETPLACE_STATE")}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              >
                <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>View</span>
              </button>
            </div>
          </div>

          {/* 6. Add Category-wise HSN Code */}
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] items-start lg:items-center gap-3">
            <label className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
              6. Add Category-wise HSN Code
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                aria-label="6. Category Name"
                type="text"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="Category (e.g. SHIRT, SAREE)"
                className="w-full sm:w-56 h-10 sm:h-11 px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <input
                aria-label="6. HSN Code"
                type="text"
                value={categoryHsnCode}
                onChange={(e) => setCategoryHsnCode(e.target.value)}
                placeholder="HSN Code (e.g. 6205)"
                className="w-full sm:w-56 h-10 sm:h-11 px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <button
                type="button"
                disabled={savingType === "CATEGORY_HSN"}
                onClick={() =>
                  handleSave(
                    "CATEGORY_HSN",
                    { key1: categoryName, value1: categoryHsnCode },
                    () => {
                      setCategoryName("");
                      setCategoryHsnCode("");
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingType === "CATEGORY_HSN" ? "Saving..." : "Save"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewModalType("CATEGORY_HSN")}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              >
                <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>View</span>
              </button>
            </div>
          </div>
        </section>

        {/* View modal for each dictionary form */}
        <Modal
          open={!!viewModalType}
          onClose={() => setViewModalType(null)}
          title={`${TAB_LABELS.find((tab) => tab.type === viewModalType)?.label || "Dictionary"} Entries`}
          size="lg"
        >
          <div className="space-y-3">
            <div className="max-h-[340px] overflow-y-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
              <table className="w-full text-left border-collapse font-sans">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#F0EAE0] dark:divide-white/[0.06]">
                    <th className="px-4 py-2.5 sm:py-3 text-left">
                      {viewModalType === "PINCODE_STATE"
                        ? "Pincode"
                        : viewModalType === "MARKETPLACE_PREFIX" ||
                          viewModalType === "MARKETPLACE_COMMISSION_PARTICULAR"
                        ? "Marketplace"
                        : viewModalType === "AMAZON_PAYMENT_DESC"
                        ? "Fee Type"
                        : viewModalType === "CATEGORY_HSN"
                        ? "Category"
                        : "Marketplace State"}
                    </th>
                    <th className="px-4 py-2.5 sm:py-3 text-left">
                      {viewModalType === "PINCODE_STATE" ||
                      viewModalType === "OC_MARKETPLACE_STATE"
                        ? "State"
                        : viewModalType === "MARKETPLACE_PREFIX"
                        ? "Invoice Prefix"
                        : viewModalType === "AMAZON_PAYMENT_DESC"
                        ? "Payment Description"
                        : viewModalType === "CATEGORY_HSN"
                        ? "HSN Code"
                        : "Invoice Particulars"}
                    </th>
                    {viewModalType === "MARKETPLACE_COMMISSION_PARTICULAR" && (
                      <>
                        <th className="px-4 py-2.5 sm:py-3 text-left">HSNCode</th>
                        <th className="px-4 py-2.5 sm:py-3 text-left">TDSRate</th>
                      </>
                    )}
                    <th className="px-4 py-2.5 sm:py-3 w-16 text-left">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                  {modalEntries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={
                          viewModalType === "MARKETPLACE_COMMISSION_PARTICULAR"
                            ? 5
                            : 3
                        }
                        className="py-16 text-center text-slate-500 dark:text-slate-400"
                      >
                        No records found.
                      </td>
                    </tr>
                  ) : (
                    modalEntries.map((entry) => (
                      <tr
                        key={entry.id}
                        className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors divide-x divide-[#F0EAE0] dark:divide-white/[0.06]"
                      >
                        <td className="px-4 py-3 font-semibold text-[#0A0E1A] dark:text-white text-left">
                          {entry.key1}
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200 text-left">
                          {entry.value1}
                        </td>
                        {viewModalType === "MARKETPLACE_COMMISSION_PARTICULAR" && (
                          <>
                          <td className="px-4 py-3 font-mono text-slate-500 dark:text-slate-300 text-left">
                              {entry.value2 || "-"}
                            </td>
                          <td className="px-4 py-3 text-left font-mono font-semibold text-[#B88728] dark:text-[#E8C16D]">
                              {Number(entry.numericValue || 0).toFixed(2)}
                            </td>
                          </>
                        )}
                        <td className="px-4 py-3 text-left">
                          <button
                            type="button"
                            onClick={() => handleDelete(entry.id)}
                            title="Delete entry"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition"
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

          </div>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
