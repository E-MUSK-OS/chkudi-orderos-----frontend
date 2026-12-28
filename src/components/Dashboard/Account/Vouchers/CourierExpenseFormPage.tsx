"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Loader2,
  Save,
  Truck,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import {
  CourierExpensePayload,
  courierExpenseService,
} from "./services/courierExpense.service";

const BASE_ROUTE = "/dashboard/account/vouchers/courier-expense";

function toIsoDate(val?: string | null): string {
  if (!val) return new Date().toISOString().slice(0, 10);
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function createInitialForm(): CourierExpensePayload {
  return {
    date: new Date().toISOString().slice(0, 10),
    courierPartner: "",
    orderNo: "",
    invoiceNo: "",
    trackingNo: "",
    weight: 0,
    amount: 0,
  };
}

interface CourierExpenseFormPageProps {
  expenseId?: string;
}

export default function CourierExpenseFormPage({ expenseId }: CourierExpenseFormPageProps) {
  const router = useRouter();
  const isEdit = Boolean(expenseId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloadingSheet, setDownloadingSheet] = useState(false);
  const [uploadingSheet, setUploadingSheet] = useState(false);

  const [courierPartners, setCourierPartners] = useState<string[]>([]);
  const [formTab, setFormTab] = useState<"manual" | "upload">("manual");
  const [form, setForm] = useState<CourierExpensePayload>(createInitialForm);
  const [uploadPartner, setUploadPartner] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        if (expenseId) {
          const { record, courierPartners: partners } =
            await courierExpenseService.getById(expenseId);
          if (!active) return;
          setCourierPartners(partners || []);
          setForm({
            date: toIsoDate(record.date || record.createdAt),
            courierPartner: record.courierPartner || "",
            orderNo: record.orderNo || "",
            invoiceNo: record.invoiceNo || "",
            trackingNo: record.trackingNo || "",
            weight: Number(record.weight || 0),
            amount: Number(record.amount || 0),
          });
        } else {
          const data = await courierExpenseService.getAll({ page: 1, limit: 1 });
          if (!active) return;
          const partners = data.courierPartners || [];
          setCourierPartners(partners);
          setUploadPartner(partners[0] || "");
        }
      } catch (err: unknown) {
        if (active) {
          toast.error(err instanceof Error ? err.message : "Failed to load courier expense");
          if (expenseId) router.push(BASE_ROUTE);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [expenseId, router]);

  const partnerOptions: ThemeSelectOption[] = useMemo(
    () => courierPartners.map((name) => ({ value: name, label: name })),
    [courierPartners]
  );

  const handleSaveManual = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!form.courierPartner.trim()) {
      toast.error("Please select a Courier Partner.");
      return;
    }
    if (!form.orderNo.trim()) {
      toast.error("Please enter an Order No.");
      return;
    }
    if (form.weight < 0) {
      toast.error("Weight cannot be negative.");
      return;
    }
    if (form.amount < 0) {
      toast.error("Amount cannot be negative.");
      return;
    }

    try {
      setSaving(true);
      const payload: CourierExpensePayload = {
        ...form,
        courierPartner: form.courierPartner.trim(),
        orderNo: form.orderNo.trim(),
        invoiceNo: form.invoiceNo?.trim() || "",
        trackingNo: form.trackingNo?.trim() || "",
      };
      if (expenseId) {
        await courierExpenseService.update(expenseId, payload);
        toast.success("Courier expense updated successfully.");
      } else {
        await courierExpenseService.create(payload);
        toast.success("Courier expense saved successfully.");
      }
      router.push(BASE_ROUTE);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save courier expense");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadOrders = async () => {
    if (!uploadPartner.trim()) {
      toast.error("Please select a courier partner name first.");
      return;
    }
    try {
      setDownloadingSheet(true);
      await courierExpenseService.downloadSellerShippingOrders(uploadPartner);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to download seller shipping orders"
      );
    } finally {
      setDownloadingSheet(false);
    }
  };

  const handleUploadFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!uploadPartner.trim()) {
      toast.error("Please select a courier partner name first.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      setUploadingSheet(true);
      const res = await courierExpenseService.uploadSheet(uploadPartner, file);
      toast.success(
        `Uploaded ${res.processed} expense(s)${res.skipped ? `, ${res.skipped} skipped` : ""}.`
      );
      if (res.errors?.length) {
        toast.warning(res.errors[0]);
      }
      router.push(BASE_ROUTE);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to upload sheet");
    } finally {
      setUploadingSheet(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <DashboardLayout title={isEdit ? "Edit Courier Expense" : "Create Courier Expense"}>
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full min-h-0">
        {/* Page Header Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Truck className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  {isEdit ? "Edit Courier Expense" : "Courier Expense"}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {isEdit
                    ? "Update seller shipping courier expense details."
                    : "Add courier expense manually or upload seller shipping sheet."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {formTab === "manual" && (
                <button
                  type="button"
                  disabled={saving || loading}
                  onClick={() => handleSaveManual()}
                  className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm cursor-pointer disabled:opacity-50 transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? "Saving..." : "Save"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => router.push(BASE_ROUTE)}
                className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] cursor-pointer transition-all"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            </div>
          </div>
        </section>

        {/* Form Card */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[#E7E0D2] dark:border-white/[0.08] px-4 sm:px-6 pt-3 bg-[#FEFAEE]/60 dark:bg-[#080B11]/60">
            <button
              type="button"
              onClick={() => setFormTab("manual")}
              className={`px-4 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
                formTab === "manual"
                  ? "border-[#B88728] dark:border-[#F5C451] text-[#0A0E1A] dark:text-[#F5C451] bg-white dark:bg-[#0F1626]"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Manual
            </button>
            {!isEdit && (
              <button
                type="button"
                onClick={() => setFormTab("upload")}
                className={`px-4 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  formTab === "upload"
                    ? "border-[#B88728] dark:border-[#F5C451] text-[#0A0E1A] dark:text-[#F5C451] bg-white dark:bg-[#0F1626]"
                    : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Upload Sheet</span>
              </button>
            )}
          </div>

          {loading ? (
            <div className="p-12 text-center text-xs sm:text-sm text-slate-400">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading...</span>
              </span>
            </div>
          ) : formTab === "manual" ? (
            <form onSubmit={handleSaveManual} className="p-4 sm:p-7 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
                <div>
                  <label className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Select Courier Partner <span className="text-red-500">*</span>
                  </label>
                  <ThemeSelectDropdown
                    value={form.courierPartner}
                    onChange={(val) =>
                      setForm((prev) => ({ ...prev, courierPartner: val }))
                    }
                    options={partnerOptions}
                    placeholder="Select Courier Partner"
                    searchable
                    searchPlaceholder="Search courier partner..."
                    usePortal
                    className="w-full"
                    buttonClassName="w-full justify-between h-10 sm:h-11 px-4 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ce-order-no"
                    className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Order No <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="ce-order-no"
                    type="text"
                    value={form.orderNo}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, orderNo: e.target.value }))
                    }
                    placeholder="Enter Order No"
                    className="w-full h-10 sm:h-11 px-4 text-xs sm:text-sm rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Date
                  </label>
                  <DatePicker
                    value={form.date}
                    onChange={(_, dateStr) =>
                      setForm((prev) => ({ ...prev, date: dateStr || prev.date }))
                    }
                    placeholder="YYYY-MM-DD"
                    dateFormat="yyyy-MM-dd"
                    allowInput
                    className="w-full"
                    buttonClassName="w-full h-10 sm:h-11 px-4 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ce-invoice-no"
                    className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Invoice No
                  </label>
                  <input
                    id="ce-invoice-no"
                    type="text"
                    value={form.invoiceNo || ""}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, invoiceNo: e.target.value }))
                    }
                    placeholder="Enter Invoice No"
                    className="w-full h-10 sm:h-11 px-4 text-xs sm:text-sm rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ce-tracking-no"
                    className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Tracking No
                  </label>
                  <input
                    id="ce-tracking-no"
                    type="text"
                    value={form.trackingNo || ""}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, trackingNo: e.target.value }))
                    }
                    placeholder="Enter Tracking No"
                    className="w-full h-10 sm:h-11 px-4 text-xs sm:text-sm rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="ce-weight"
                      className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5"
                    >
                      Weight
                    </label>
                    <input
                      id="ce-weight"
                      type="number"
                      step="any"
                      min={0}
                      value={form.weight}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          weight: parseFloat(e.target.value || "0") || 0,
                        }))
                      }
                      className="w-full h-10 sm:h-11 px-4 text-xs sm:text-sm font-mono rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ce-amount"
                      className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5"
                    >
                      Amount
                    </label>
                    <input
                      id="ce-amount"
                      type="number"
                      step="any"
                      min={0}
                      value={form.amount}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          amount: parseFloat(e.target.value || "0") || 0,
                        }))
                      }
                      className="w-full h-10 sm:h-11 px-4 text-xs sm:text-sm font-mono rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                </div>
              </div>
            </form>
          ) : (
            <div className="p-4 sm:p-7 space-y-5 max-w-4xl">
              <div className="grid grid-cols-1 md:grid-cols-[270px_minmax(0,1fr)] gap-2 md:gap-4 md:items-center">
                <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 md:text-right md:whitespace-nowrap">
                  Select courier partner name <span className="text-red-500">*</span>
                </label>
                <ThemeSelectDropdown
                  value={uploadPartner}
                  onChange={setUploadPartner}
                  options={partnerOptions}
                  placeholder="Select Courier Partner"
                  searchable
                  searchPlaceholder="Search courier partner..."
                  usePortal
                  className="w-full max-w-md"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-4 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[270px_minmax(0,1fr)] gap-2 md:gap-4 md:items-center">
                <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 md:text-right md:whitespace-nowrap">
                  Upload seller shipping courier expense
                </span>
                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    disabled={downloadingSheet}
                    onClick={handleDownloadOrders}
                    className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-all disabled:opacity-50 whitespace-nowrap"
                  >
                    {downloadingSheet ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>Download Seller Shipping Orders</span>
                  </button>
                  <button
                    type="button"
                    disabled={uploadingSheet}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-all disabled:opacity-50 whitespace-nowrap"
                  >
                    {uploadingSheet ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>Upload</span>
                  </button>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleUploadFileChange}
                aria-label="Upload courier expense sheet"
                className="hidden"
              />
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
