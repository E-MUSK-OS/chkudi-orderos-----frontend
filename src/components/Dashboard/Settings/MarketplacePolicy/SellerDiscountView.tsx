"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import SearchBar from "@/components/ui/SearchBar";
import DatePicker from "@/components/ui/DatePicker";
import Pagination from "@/components/ui/Pagination";
import { Switch } from "@/components/ui/switch";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import {
  SellerDiscountPayload,
  SellerDiscountRecord,
  sellerDiscountService,
} from "./services/sellerDiscount.service";

function fmtDateTime(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function createInitialForm(): SellerDiscountPayload {
  return {
    marketplaceName: "",
    marketplaceSubSku: "",
    isActive: true,
    fromDate: "",
    toDate: "",
    discountPercent: 0,
  };
}

function toIsoDate(value: string): string {
  const match = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value;
}

function toDateTime(value: string, endOfDay = false): string {
  const date = toIsoDate(value);
  return date ? `${date}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z` : "";
}

export default function SellerDiscountView() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [records, setRecords] = useState<SellerDiscountRecord[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [marketplaces, setMarketplaces] = useState<string[]>([]);
  const [subSkus, setSubSkus] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [form, setForm] = useState<SellerDiscountPayload>(createInitialForm);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await sellerDiscountService.getAll();
      setRecords(data.records || []);
      setMarketplaces(data.marketplaces || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load seller discount records");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    let cancelled = false;
    setSubSkus([]);
    if (!form.marketplaceName) return;
    sellerDiscountService
      .getSubSkus(form.marketplaceName)
      .then((skus) => {
        if (!cancelled) setSubSkus(skus);
      })
      .catch((err: any) => {
        if (!cancelled) toast.error(err?.message || "Failed to load marketplace SKUs");
      });
    return () => {
      cancelled = true;
    };
  }, [form.marketplaceName]);

  const marketplaceOptions: ThemeSelectOption[] = useMemo(
    () => marketplaces.map((m) => ({ value: m, label: m })),
    [marketplaces]
  );

  const subSkuOptions: ThemeSelectOption[] = useMemo(
    () => subSkus.map((s) => ({ value: s, label: s })),
    [subSkus]
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.marketplaceName.toLowerCase().includes(q) ||
        r.marketplaceSubSku.toLowerCase().includes(q)
    );
  }, [records, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const paginatedRecords = useMemo(
    () => filteredRecords.slice((page - 1) * pageSize, page * pageSize),
    [filteredRecords, page, pageSize]
  );

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.marketplaceName.trim()) {
      toast.error("Please select a Marketplace Name.");
      return;
    }
    if (!form.marketplaceSubSku.trim()) {
      toast.error("Please select a Marketplace Sub SKU.");
      return;
    }
    if (form.discountPercent < 0 || form.discountPercent > 100) {
      toast.error("Discount % must be between 0 and 100.");
      return;
    }
    if (form.fromDate && form.toDate && toIsoDate(form.toDate) < toIsoDate(form.fromDate)) {
      toast.error("To Date cannot be earlier than From Date.");
      return;
    }

    try {
      setSaving(true);
      await sellerDiscountService.create({
        ...form,
        fromDate: form.fromDate ? toDateTime(form.fromDate) : null,
        toDate: form.toDate ? toDateTime(form.toDate, true) : null,
      });
      setForm(createInitialForm());
      await fetchData();
      toast.success("Seller discount record added.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to add seller discount record");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (record: SellerDiscountRecord) => {
    try {
      const updated = await sellerDiscountService.update(record.id, {
        isActive: !record.isActive,
      });
      setRecords((prev) =>
        prev.map((r) => (r.id === record.id ? updated : r))
      );
      toast.success(
        `Discount ${updated.isActive ? "activated" : "deactivated"}.`
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await sellerDiscountService.remove(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
      toast.success("Seller discount record deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete record");
    }
  };

  const handleDownloadCsv = () => {
    if (filteredRecords.length === 0) {
      toast.error("No seller discount records to download.");
      return;
    }
    const headers = [
      "No.",
      "Marketplace Name",
      "Marketplace Sub SKU",
      "Active",
      "From Date",
      "To Date",
      "Discount %",
    ];
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = filteredRecords.map((r, i) => [
      String(i + 1),
      escapeCsv(r.marketplaceName),
      escapeCsv(r.marketplaceSubSku),
      r.isActive ? "Active" : "Inactive",
      escapeCsv(fmtDateTime(r.fromDate)),
      escapeCsv(fmtDateTime(r.toDate)),
      Number(r.discountPercent || 0).toFixed(2),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "marketplace-sub-sku-discount-records.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout title="Marketplace Sub SKU Discount Records">
      <div className="mx-auto flex w-full max-w-[1600px] min-h-0 flex-col gap-4 font-sans sm:gap-6 xl:h-[calc(100dvh-135px)] xl:overflow-hidden">
        {/* Page Header Card */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <ShieldCheck className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <div className="min-w-0 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Marketplace Sub SKU Discount Records
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Manage marketplace Sub SKU discount percentages and active validity periods.
                </p>
              </div>
            </div>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-5 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm cursor-pointer transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Download</span>
          </button>
          </div>
        </div>

        {/* Inline Add Form Card */}
        <form name="seller-discount-view-form"
          onSubmit={handleAdd}
          className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm"
        >
          <div className="grid grid-cols-1 sm:grid-cols-6 2xl:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3 2xl:col-span-2">
              <label className="block text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] mb-1.5">
                Marketplace Name
              </label>
              <ThemeSelectDropdown
                value={form.marketplaceName}
                onChange={(v) =>
                  setForm((prev) => ({ ...prev, marketplaceName: v, marketplaceSubSku: "" }))
                }
                options={marketplaceOptions}
                placeholder="Select Marketplace"
                searchable
                searchPlaceholder="Search marketplace..."
                className="w-full"
                buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
            </div>

            <div className="sm:col-span-3 2xl:col-span-3">
              <label className="block text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] mb-1.5">
                Marketplace Sub SKU
              </label>
              <ThemeSelectDropdown
                value={form.marketplaceSubSku}
                onChange={(v) =>
                  setForm((prev) => ({ ...prev, marketplaceSubSku: v }))
                }
                options={subSkuOptions}
                placeholder={form.marketplaceName ? "Select Sub SKU" : "Select Marketplace first"}
                disabled={!form.marketplaceName || subSkuOptions.length === 0}
                searchable
                searchPlaceholder="Search Sub SKU..."
                className="w-full"
                buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
            </div>

            <div className="sm:col-span-3 2xl:col-span-2">
              <label className="block text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] mb-1.5">
                From Date
              </label>
              <DatePicker
                value={form.fromDate || ""}
                onChange={(_, dateStr) =>
                  setForm((prev) => ({ ...prev, fromDate: dateStr || "" }))
                }
                placeholder="DD-MM-YYYY"
                dateFormat="dd-MM-yyyy"
                allowInput
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
            </div>

            <div className="sm:col-span-3 2xl:col-span-2">
              <label className="block text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] mb-1.5">
                To Date
              </label>
              <DatePicker
                value={form.toDate || ""}
                onChange={(_, dateStr) =>
                  setForm((prev) => ({ ...prev, toDate: dateStr || "" }))
                }
                placeholder="DD-MM-YYYY"
                dateFormat="dd-MM-yyyy"
                allowInput
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
            </div>

            <div className="sm:col-span-2 2xl:col-span-1">
              <label className="block text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] mb-1.5 whitespace-nowrap">
                Discount %
              </label>
              <input aria-label="Discount %" 
                type="number"
                step="any"
                min="0"
                max="100"
                value={form.discountPercent}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  setForm((prev) => ({
                    ...prev,
                    discountPercent: Number.isFinite(v) ? v : 0,
                  }));
                }}
                className="w-full h-10 sm:h-11 px-2.5 text-right text-xs font-mono rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="sm:col-span-2 2xl:col-span-1">
              <label className="block text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] mb-1.5 text-center">
                {form.isActive ? "Active" : "Inactive"}
              </label>
              <div className="w-full inline-flex items-center justify-center h-10 sm:h-11">
                <Switch
                  checked={form.isActive}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({ ...prev, isActive: checked }))
                  }
                  aria-label="Active discount"
                  className="data-checked:bg-emerald-500 dark:data-checked:bg-emerald-500"
                />
              </div>
            </div>

            <div className="sm:col-span-2 2xl:col-span-1">
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-1 h-10 sm:h-11 px-3 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] disabled:opacity-60 text-xs font-bold text-[#0A0E1A] cursor-pointer transition shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{saving ? "..." : "Add"}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Records Table Card */}
        <section className="flex min-h-0 flex-1 flex-col max-h-[65dvh] lg:max-h-none xl:min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[#E7E0D2] dark:border-white/[0.08] px-5 py-4 bg-white dark:bg-[#0F1626] gap-3">
            <div className="flex items-center gap-2.5">
              <div className="grid h-7 w-7 place-items-center rounded-lg bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/30 text-[#B88728] dark:text-[#E8C16D] shrink-0">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Saved Discount Records
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Marketplace discounts by Sub SKU and validity period
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
              <SearchBar
                value={searchQuery}
                onChange={(value) => {
                  setSearchQuery(value);
                  setPage(1);
                }}
                placeholder="Search marketplace or Sub SKU..."
                ariaLabel="Search marketplace or Sub SKU"
                className="w-full sm:w-64 flex-initial"
              />
            </div>
          </div>

          <div className="w-full min-h-0 flex-1 overflow-auto overscroll-contain custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[820px] font-sans">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#F0EAE0] dark:divide-white/[0.06] whitespace-nowrap">
                  <th className="py-3.5 px-4 text-center w-14">No.</th>
                  <th className="py-3.5 px-4 text-left">Marketplace Name</th>
                  <th className="py-3.5 px-4 text-left">Marketplace Sub SKU</th>
                  <th className="py-3.5 px-4 text-left w-24">Active</th>
                  <th className="py-3.5 px-4 text-left">From Date</th>
                  <th className="py-3.5 px-4 text-left">To Date</th>
                  <th className="py-3.5 px-4 text-left w-28">Discount %</th>
                  <th className="py-3.5 px-4 text-center w-20">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-slate-400">
                      Loading seller discount records...
                    </td>
                  </tr>
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-slate-400">
                      No seller discount records found.
                    </td>
                  </tr>
                ) : (
                  paginatedRecords.map((r, idx) => (
                    <tr
                      key={r.id}
                      className="transition-colors hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] divide-x divide-[#F0EAE0] dark:divide-white/[0.06]"
                    >
                      <td className="py-3.5 px-4 text-center font-bold text-slate-500 dark:text-slate-400">
                        {(page - 1) * pageSize + idx + 1}
                      </td>
                      <td className="py-3.5 px-4 text-left font-semibold text-slate-900 dark:text-white">
                        {r.marketplaceName}
                      </td>
                      <td className="py-3.5 px-4 text-left font-mono text-slate-900 dark:text-slate-200">
                        {r.marketplaceSubSku}
                      </td>
                      <td className="py-3.5 px-4 text-left">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(r)}
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                            r.isActive
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                              : "bg-slate-200/70 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 border border-slate-300/60 dark:border-white/[0.08]"
                          }`}
                        >
                          {r.isActive ? "Active" : "Inactive"}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-left font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {fmtDateTime(r.fromDate)}
                      </td>
                      <td className="py-3.5 px-4 text-left font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {fmtDateTime(r.toDate)}
                      </td>
                      <td className="py-3.5 px-4 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        {Number(r.discountPercent || 0).toFixed(2)}%
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          title="Delete Record"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-white/[0.1] text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition"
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
          <Pagination
            page={page}
            totalPages={totalPages}
            totalRecords={filteredRecords.length}
            pageSize={pageSize}
            itemName="records"
            variant="theme"
            options={[10, 20, 50, 100]}
            className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] px-4 py-3 dark:border-white/[0.08] dark:bg-[#080B11] sm:px-6 sm:py-3.5"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </section>
      </div>
    </DashboardLayout>
  );
}
