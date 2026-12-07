"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Eye, Save, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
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
  const [gstRate, setGstRate] = useState("0");

  // 5. OCMarketplaceStates
  const [ocMarketplaceState, setOcMarketplaceState] = useState("");
  const [ocMappedState, setOcMappedState] = useState("");

  // View Modal & Bottom Table Tab
  const [viewModalType, setViewModalType] = useState<
    "MARKETPLACE_PREFIX" | "MARKETPLACE_COMMISSION_PARTICULAR" | null
  >(null);
  const [activeTab, setActiveTab] = useState<DictionaryEntryType>("PINCODE_STATE");
  const [tableSearch, setTableSearch] = useState("");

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
    if (!payload.key1.trim() || !payload.value1.trim()) {
      toast.error("Please fill in all required fields.");
      return;
    }
    try {
      setSavingType(type);
      await dictionaryService.saveEntry({ type, ...payload });
      toast.success("Saved successfully.");
      onSuccess();
      setActiveTab(type);
      await fetchDictionary();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save entry");
    } finally {
      setSavingType(null);
    }
  };

  const handleDelete = async (id: string) => {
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
    };
    for (const e of entries) {
      if (grouped[e.type]) grouped[e.type].push(e);
    }
    return grouped;
  }, [entries]);

  const filteredTabEntries = useMemo(() => {
    const list = entriesByType[activeTab] || [];
    const q = tableSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (e) =>
        e.key1.toLowerCase().includes(q) ||
        e.value1.toLowerCase().includes(q) ||
        (e.value2 || "").toLowerCase().includes(q)
    );
  }, [entriesByType, activeTab, tableSearch]);

  const modalEntries = viewModalType ? entriesByType[viewModalType] || [] : [];

  return (
    <DashboardLayout title="Dictionary">
      <div className="p-4 sm:p-6 space-y-4">
        {/* Header Card */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F1A] p-4 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[#FEFAEE] dark:bg-[#E8C16D]/10 text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-bold text-[#0A0E1A] dark:text-white leading-snug">
                Dictionary
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Setting / Dictionary
              </p>
            </div>
          </div>
        </div>

        {/* 5 Dictionary Forms Card */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 shadow-xs space-y-4">
          {/* 1. Add new Pincode with State */}
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] items-start lg:items-center gap-3 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
            <label className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
              1. Add new Pincode with State
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <input aria-label="1. Add new Pincode with State"
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Pincode"
                className="w-full sm:w-56 h-9 px-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <ThemeSelectDropdown
                value={pincodeState}
                onChange={setPincodeState}
                options={stateOptions}
                placeholder="Select State"
                searchable
                searchPlaceholder="Search state..."
                className="w-full sm:w-56"
                buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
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
                      setPincodeState("");
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingType === "PINCODE_STATE" ? "Saving..." : "Save"}</span>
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
                buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
              <input aria-label="2. Add Marketplace Invoice Prefix"
                type="text"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                placeholder="Invoice Prefix"
                className="w-full sm:w-56 h-9 px-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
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
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingType === "MARKETPLACE_PREFIX" ? "Saving..." : "Save"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewModalType("MARKETPLACE_PREFIX")}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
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
                buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
              <input aria-label="3. Add Amazon Payment Description."
                type="text"
                value={paymentDescription}
                onChange={(e) => setPaymentDescription(e.target.value)}
                placeholder="New Payment Description"
                className="w-full sm:w-56 h-9 px-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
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
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingType === "AMAZON_PAYMENT_DESC" ? "Saving..." : "Save"}
                </span>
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
                buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
              <input aria-label="4. Add Marketplace Commission Invoice Particular."
                type="text"
                value={particulars}
                onChange={(e) => setParticulars(e.target.value)}
                placeholder="Particulars"
                className="w-full sm:w-44 h-9 px-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <input aria-label="4. Add Marketplace Commission Invoice Particular."
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                placeholder="HSN Code"
                className="w-full sm:w-32 h-9 px-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <input aria-label="4. Add Marketplace Commission Invoice Particular."
                type="number"
                min={0}
                step="any"
                value={gstRate}
                onChange={(e) => setGstRate(e.target.value)}
                className="w-full sm:w-24 h-9 px-3 text-right font-mono text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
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
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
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
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              >
                <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>View</span>
              </button>
            </div>
          </div>

          {/* 5. Add new OCMarketplaceStates */}
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] items-start lg:items-center gap-3">
            <label className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
              5. Add new OCMarketplaceStates
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <input aria-label="5. Add new OCMarketplaceStates"
                type="text"
                value={ocMarketplaceState}
                onChange={(e) => setOcMarketplaceState(e.target.value)}
                placeholder="Marketplace State"
                className="w-full sm:w-56 h-9 px-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
              <ThemeSelectDropdown
                value={ocMappedState}
                onChange={setOcMappedState}
                options={stateOptions}
                placeholder="Select State"
                searchable
                searchPlaceholder="Search state..."
                className="w-full sm:w-56"
                buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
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
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingType === "OC_MARKETPLACE_STATE" ? "Saving..." : "Save"}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Saved Dictionary Entries (Fetched from DB) */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-xs overflow-hidden">
          <div className="px-4 sm:px-5 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#FEFAEE]/40 dark:bg-[#080B11]">
            <div className="flex flex-wrap items-center gap-1.5">
              {TAB_LABELS.map((tab) => {
                const active = activeTab === tab.type;
                const count = entriesByType[tab.type]?.length || 0;
                return (
                  <button
                    key={tab.type}
                    type="button"
                    onClick={() => setActiveTab(tab.type)}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-[#E8C16D] text-[#0A0E1A] font-bold shadow-xs"
                        : "bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        active
                          ? "bg-[#0A0E1A]/15 text-[#0A0E1A]"
                          : "bg-slate-100 dark:bg-white/[0.08] text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input aria-label="Search saved entries"
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Search saved entries..."
                className="w-full h-8 pl-8 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>
          </div>

          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                  <th className="py-2.5 px-3 text-center w-12">No.</th>
                  <th className="py-2.5 px-3">
                    {activeTab === "PINCODE_STATE"
                      ? "Pincode"
                      : activeTab === "AMAZON_PAYMENT_DESC"
                      ? "Fee Type"
                      : activeTab === "OC_MARKETPLACE_STATE"
                      ? "Marketplace State"
                      : activeTab === "MARKETPLACE_COMMISSION_PARTICULAR"
                      ? "MarketplaceName"
                      : "Marketplace"}
                  </th>
                  <th className="py-2.5 px-3">
                    {activeTab === "PINCODE_STATE" || activeTab === "OC_MARKETPLACE_STATE"
                      ? "State"
                      : activeTab === "MARKETPLACE_PREFIX"
                      ? "InvoicePrefix"
                      : activeTab === "AMAZON_PAYMENT_DESC"
                      ? "Payment Description"
                      : "InvoiceParticulars"}
                  </th>
                  {activeTab === "MARKETPLACE_COMMISSION_PARTICULAR" && (
                    <>
                      <th className="py-2.5 px-3">HSNCode</th>
                      <th className="py-2.5 px-3 text-right">TDSRate</th>
                    </>
                  )}
                  <th className="py-2.5 px-3 text-center w-20">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                {loading ? (
                  <tr>
                    <td
                      colSpan={activeTab === "MARKETPLACE_COMMISSION_PARTICULAR" ? 6 : 4}
                      className="py-10 text-center text-slate-400"
                    >
                      Loading dictionary entries...
                    </td>
                  </tr>
                ) : filteredTabEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={activeTab === "MARKETPLACE_COMMISSION_PARTICULAR" ? 6 : 4}
                      className="py-10 text-center text-slate-400"
                    >
                      No saved entries found.
                    </td>
                  </tr>
                ) : (
                  filteredTabEntries.map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]"
                    >
                      <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#0A0E1A] dark:text-white">
                        {entry.key1}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                        {entry.value1}
                      </td>
                      {activeTab === "MARKETPLACE_COMMISSION_PARTICULAR" && (
                        <>
                          <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-300">
                            {entry.value2 || "-"}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#B88728] dark:text-[#E8C16D]">
                            {Number(entry.numericValue || 0).toFixed(2)}
                          </td>
                        </>
                      )}
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDelete(entry.id)}
                          title="Delete entry"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition"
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

        {/* View Modal for #2 and #4 */}
        <Modal
          open={!!viewModalType}
          onClose={() => setViewModalType(null)}
          title={
            viewModalType === "MARKETPLACE_PREFIX"
              ? "Marketplace Invoice Prefixes"
              : "Marketplace Commission Invoice Particulars"
          }
          size="lg"
        >
          <div className="space-y-3">
            <div className="max-h-[340px] overflow-y-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                    <th className="py-2.5 px-3">
                      {viewModalType === "MARKETPLACE_PREFIX"
                        ? "Marketplace"
                        : "MarketplaceName"}
                    </th>
                    <th className="py-2.5 px-3">
                      {viewModalType === "MARKETPLACE_PREFIX"
                        ? "InvoicePrefix"
                        : "InvoiceParticulars"}
                    </th>
                    {viewModalType === "MARKETPLACE_COMMISSION_PARTICULAR" && (
                      <>
                        <th className="py-2.5 px-3">HSNCode</th>
                        <th className="py-2.5 px-3 text-right">TDSRate</th>
                      </>
                    )}
                    <th className="py-2.5 px-3 text-center w-16">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                  {modalEntries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={
                          viewModalType === "MARKETPLACE_COMMISSION_PARTICULAR"
                            ? 5
                            : 3
                        }
                        className="py-10 text-center text-slate-400"
                      >
                        No records found.
                      </td>
                    </tr>
                  ) : (
                    modalEntries.map((entry) => (
                      <tr
                        key={entry.id}
                        className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]"
                      >
                        <td className="py-2 px-3 font-medium text-[#0A0E1A] dark:text-white">
                          {entry.key1}
                        </td>
                        <td className="py-2 px-3 text-slate-700 dark:text-slate-200">
                          {entry.value1}
                        </td>
                        {viewModalType === "MARKETPLACE_COMMISSION_PARTICULAR" && (
                          <>
                            <td className="py-2 px-3 font-mono text-slate-500 dark:text-slate-300">
                              {entry.value2 || "-"}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-semibold text-[#B88728] dark:text-[#E8C16D]">
                              {Number(entry.numericValue || 0).toFixed(2)}
                            </td>
                          </>
                        )}
                        <td className="py-2 px-3 text-center">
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

            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => setViewModalType(null)}
                className="inline-flex items-center justify-center h-8 px-3 rounded-lg bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] cursor-pointer transition"
                title="Close"
              >
                X
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
