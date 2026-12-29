"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  Eye,
  FileText,
  Save,
  Trash2,
  Upload,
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
import { CuttingPartyOption } from "../Production/services/cuttingOrder.service";
import {
  PurchaseIndraftBarcodeRow,
  PurchaseIndraftItemRow,
  purchaseIndraftService,
} from "./services/purchaseIndraft.service";

const LIST_PATH = "/dashboard/purchase/finish-goods/indraft";

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function fmtMoney(n: number): string {
  return `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export default function CreatePurchaseIndraftView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [indraftNo, setIndraftNo] = useState("PFID/2026-2027/1");
  const [indraftDate, setIndraftDate] = useState(todayIso());
  const [partyChallanNo, setPartyChallanNo] = useState("");

  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGst, setPartyGst] = useState("");

  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [items, setItems] = useState<PurchaseIndraftItemRow[]>([]);
  const [barcodes, setBarcodes] = useState<PurchaseIndraftBarcodeRow[]>([]);
  const [uploadMode, setUploadMode] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [preparedBy, setPreparedBy] = useState("OrderOS User");
  const [remarks, setRemarks] = useState("");

  const [parties, setParties] = useState<CuttingPartyOption[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [addPartyModalOpen, setAddPartyModalOpen] = useState(false);

  useEffect(() => {
    if (!isEdit) {
      const raf = requestAnimationFrame(() => setDrawerOpen(true));
      return () => cancelAnimationFrame(raf);
    }
  }, [isEdit]);

  const loadInitial = useCallback(async () => {
    try {
      setLoading(true);
      const data = await purchaseIndraftService.getAll();
      setParties(data.parties || []);
      setPreparedBy(data.preparedBy || "OrderOS User");

      if (isEdit && editId) {
        const found = (data.indrafts || []).find((r) => r.id === editId);
        if (found) {
          setIndraftNo(found.indraftNo);
          setIndraftDate(found.indraftDate ? found.indraftDate.slice(0, 10) : todayIso());
          setPartyChallanNo(found.partyChallanNo || "");
          setPartyId(found.partyId || "");
          setPartyName(found.partyName || "");
          setPartyMobile(found.partyMobile || "");
          setPartyAddress(found.partyAddress || "");
          setPartyGst(found.partyGst || "");
          setSelectedOrderIds(Array.isArray(found.orderIds) ? found.orderIds : []);
          setItems(Array.isArray(found.items) ? found.items : []);
          setBarcodes(Array.isArray(found.barcodes) ? found.barcodes : []);
          setPreparedBy(found.preparedBy || data.preparedBy || "OrderOS User");
          setRemarks(found.remarks || "");
          setDrawerOpen(false);
        } else {
          toast.error("Indraft record not found.");
        }
      } else {
        setIndraftNo(data.nextIndraftNo || "PFID/2026-2027/1");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [editId, isEdit]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const partyOptions = useMemo(
    () => [
      { value: "", label: "Select..." },
      ...parties.map((p) => ({ value: p.id, label: p.partyName })),
    ],
    [parties]
  );

  const handleSelectParty = (selectedId: string) => {
    setPartyId(selectedId);
    setSelectedOrderIds([]);
    setItems([]);
    const found = parties.find((p) => p.id === selectedId);
    if (!found) {
      setPartyName("");
      setPartyMobile("");
      setPartyAddress("");
      setPartyGst("");
      return;
    }
    setPartyName(found.partyName || "");
    setPartyMobile(found.mobile || "");
    setPartyAddress(found.address || "");
    setPartyGst(found.gstin || "");
    setDrawerOpen(false);
  };

  const updateItemReceivedQty = (idx: number, raw: number) => {
    const val = Math.max(0, Number.isFinite(raw) ? raw : 0);
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const pendingQty = Math.max(0, round2(row.receivableQty - val));
        const amount = round2(val * row.rate);
        return { ...row, receivedQty: val, pendingQty, amount };
      })
    );
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });
      const parsed: PurchaseIndraftBarcodeRow[] = [];
      for (const r of rows) {
        const barcodeVal = String(
          r.Barcode ?? r.barcode ?? r.BARCODE ?? r.Code ?? r.code ?? Object.values(r)[0] ?? ""
        ).trim();
        if (!barcodeVal) continue;
        const skuVal = String(r.SKU ?? r.sku ?? r["Product SKU"] ?? r.Product ?? "").trim();
        const sizeVal = String(r.Size ?? r.size ?? "").trim();
        const qtyVal = Number(r.Qty ?? r.qty ?? r.Quantity ?? 1) || 1;
        parsed.push({ barcode: barcodeVal, sku: skuVal, size: sizeVal, qty: qtyVal });
      }
      if (parsed.length === 0) {
        toast.error("No valid barcodes found in file.");
        return;
      }
      setBarcodes((prev) => [...prev, ...parsed]);

      // Auto-increment matching item receivedQty if SKU is present
      setItems((prev) =>
        prev.map((item) => {
          const matchedQty = parsed
            .filter(
              (b) =>
                b.sku &&
                b.sku.toLowerCase() === item.productSku.toLowerCase() &&
                (!b.size || b.size.toLowerCase() === item.size.toLowerCase())
            )
            .reduce((s, b) => s + Number(b.qty || 1), 0);
          if (matchedQty <= 0) return item;
          const nextRec = round2(item.receivedQty + matchedQty);
          return {
            ...item,
            receivedQty: nextRec,
            pendingQty: Math.max(0, round2(item.receivableQty - nextRec)),
            amount: round2(nextRec * item.rate),
          };
        })
      );
      toast.success(`Loaded ${parsed.length} barcode(s).`);
    } catch {
      toast.error("Failed to read Excel/CSV file.");
    }
  };

  const totals = useMemo(() => {
    const receivableQty = items.reduce((s, i) => s + Number(i.receivableQty || 0), 0);
    const receivedQty = items.reduce((s, i) => s + Number(i.receivedQty || 0), 0);
    const pendingQty = Math.max(0, round2(receivableQty - receivedQty));
    const amount = round2(items.reduce((s, i) => s + Number(i.amount || 0), 0));
    return { receivableQty, receivedQty, pendingQty, amount };
  }, [items]);

  const handleSave = async () => {
    if (!partyId && !partyName.trim()) {
      toast.error("Please select a party.");
      setDrawerOpen(true);
      return;
    }
    if (items.length === 0 && barcodes.length === 0) {
      toast.error("Please select at least one pending order or upload barcodes.");
      return;
    }
    try {
      setSaving(true);
      const orderNos = Array.from(new Set(items.map((i) => i.orderNo).filter(Boolean)));
      const payload = {
        indraftNo,
        indraftDate,
        partyChallanNo,
        partyId,
        partyName,
        partyMobile,
        partyAddress,
        partyGst,
        orderIds: selectedOrderIds,
        orderNos,
        preparedBy,
        remarks,
        items,
        barcodes,
      };
      if (isEdit && editId) {
        await purchaseIndraftService.update(editId, payload);
        toast.success(`Indraft ${indraftNo} updated.`);
      } else {
        await purchaseIndraftService.create(payload);
        toast.success(`Indraft ${indraftNo} created.`);
      }
      router.push(LIST_PATH);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!isEdit || !editId) return;
    try {
      setSaving(true);
      await purchaseIndraftService.remove(editId);
      toast.success(`Indraft ${indraftNo} deleted.`);
      router.push(LIST_PATH);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout fitViewport title="Indraft [ Purchase Product ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Top Header */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Indraft [ Purchase Product ]
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
              <button
                type="button"
                onClick={() => router.push(LIST_PATH)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to List</span>
              </button>

              <div className="h-9 px-3.5 rounded-full border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-xs flex items-center select-all">
                {indraftNo}
              </div>

              <div className="w-36 sm:w-40">
                <DatePicker
                  allowInput
                  value={indraftDate}
                  onChange={(_, str) => setIndraftDate(str || todayIso())}
                  placeholder="YYYY-MM-DD"
                  dateFormat="yyyy-MM-dd"
                  className="w-full"
                  buttonClassName="h-9 px-3 rounded-full text-xs font-semibold border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Sub-header Bar */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                Party Challan No
              </span>
              <input
                value={partyChallanNo}
                onChange={(e) => setPartyChallanNo(e.target.value)}
                placeholder="Party Challan No"
                className="h-9 w-48 sm:w-56 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-medium text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1B2130] border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] transition cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span className="truncate max-w-[240px]">
                {partyName ? partyName : "Select Party"}
              </span>
            </button>
          </div>
        </section>

        {/* Main Workspace + Barcodes Panel + Slide-over Party Drawer */}
        <div className="relative flex-1 min-h-0 flex flex-col lg:flex-row gap-3 min-w-0 w-full overflow-hidden">
          {/* Left: Items Table */}
          <section className="flex-1 min-w-0 min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col">
            <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
              <table className="w-full text-left border-collapse min-w-[760px] text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="py-2.5 px-3 w-10">No.</th>
                    <th className="py-2.5 px-3">Product SKU.</th>
                    <th className="py-2.5 px-3">Size.</th>
                    <th className="py-2.5 px-3 text-right">Receivable Qty.</th>
                    <th className="py-2.5 px-3 text-right">Pending Qty.</th>
                    <th className="py-2.5 px-3 text-right">Received Qty.</th>
                    <th className="py-2.5 px-3 text-right">Rate.</th>
                    <th className="py-2.5 px-3 text-right">Amount.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-slate-400">
                        Loading...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                            <FileText className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-semibold">No data available</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    items.map((row, idx) => (
                      <tr
                        key={`${row.orderId}-${row.productSku}-${row.size}-${idx}`}
                        className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-[#0A0E1A] dark:text-white">
                            {row.productSku}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {row.orderNo}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono">{row.size || "-"}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {row.receivableQty}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-amber-500 font-semibold">
                          {row.pendingQty}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step="1"
                            value={row.receivedQty}
                            onChange={(e) =>
                              updateItemReceivedQty(idx, Number(e.target.value))
                            }
                            className="h-8 w-20 px-2 text-right rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-mono outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {fmtMoney(row.rate)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                          {fmtMoney(row.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-xs">
                  <tr>
                    <td colSpan={5} className="py-2.5 px-3" />
                    <td className="py-2.5 px-3 text-right">
                      <span className="text-slate-400 mr-2">Total:</span>
                      <span className="font-mono">{totals.receivedQty}</span>
                    </td>
                    <td className="py-2.5 px-3" />
                    <td className="py-2.5 px-3 text-right">
                      <span className="text-slate-400 mr-2">Total:</span>
                      <span className="font-mono">{fmtMoney(totals.amount)}</span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Upload Bar */}
            <div className="shrink-0 p-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center gap-2 bg-[#FAF7F0]/40 dark:bg-[#080B11]/40">
              <div className="w-40">
                <ThemeSelectDropdown
                  value={uploadMode}
                  onChange={setUploadMode}
                  options={[
                    { value: "", label: "Select..." },
                    { value: "barcode", label: "Barcode Excel" },
                    { value: "sku", label: "SKU & Qty Excel" },
                  ]}
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                />
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => void handleUploadFile(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Upload</span>
              </button>
            </div>
          </section>

          {/* Right: Barcodes Panel */}
          <section className="w-full lg:w-72 xl:w-80 shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between">
              <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                Barcodes
              </span>
              <span className="text-[11px] font-semibold text-slate-400">
                Pending {totals.pendingQty} pcs
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-3 custom-scrollbar">
              {barcodes.length === 0 ? (
                <div className="h-full min-h-[160px] rounded-2xl border border-dashed border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center p-4 text-center text-xs text-slate-400">
                  Upload a file to see barcodes.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {barcodes.map((b, i) => (
                    <div
                      key={`${b.barcode}-${i}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-bold truncate">{b.barcode}</div>
                        {b.sku && (
                          <div className="text-[10px] text-slate-400 truncate">
                            {b.sku} {b.size ? `• ${b.size}` : ""}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setBarcodes((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Slide-over Party Details & Pending Orders Drawer */}
          <div
            className={`absolute inset-0 z-30 flex justify-end bg-black/10 dark:bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
              drawerOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
            onClick={() => setDrawerOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-lg sm:max-w-xl h-full bg-white dark:bg-[#0B0E14] border-l border-[#E7E0D2] dark:border-white/[0.1] shadow-2xl flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
                drawerOpen ? "translate-x-0" : "translate-x-full"
              }`}
            >
              <div className="px-4 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between">
                <h2 className="text-base font-black text-[#0A0E1A] dark:text-white">
                  Party Details &amp; Pending Orders
                </h2>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="grid h-8 w-8 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-slate-500 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    Select Party
                  </span>
                  <div className="flex-1 min-w-0">
                    <ThemeSelectDropdown
                      value={partyId}
                      onChange={handleSelectParty}
                      options={partyOptions}
                      searchable
                      searchPlaceholder="Search party..."
                      usePortal
                      className="w-full"
                      buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddPartyModalOpen(true)}
                    title="Add New Party"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-[#B88728] dark:text-[#E8C16D] hover:border-[#E8C16D] cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                  </button>
                </div>

                {/* Party Info Card */}
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#111520] p-3 grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3 rounded-xl bg-white dark:bg-[#0B0E14] border border-[#E7E0D2]/70 dark:border-white/[0.06] grid place-items-center py-4 text-slate-400">
                    <User className="w-7 h-7" />
                  </div>
                  <div className="sm:col-span-9 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-white dark:bg-[#0B0E14] p-2.5 border border-[#E7E0D2]/60 dark:border-white/[0.06]">
                      <div className="text-[10px] text-slate-400">Name</div>
                      <div className="font-bold text-[#0A0E1A] dark:text-white truncate">
                        {partyName || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0B0E14] p-2.5 border border-[#E7E0D2]/60 dark:border-white/[0.06]">
                      <div className="text-[10px] text-slate-400">Mobile</div>
                      <div className="font-mono font-bold text-[#0A0E1A] dark:text-white truncate">
                        {partyMobile || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0B0E14] p-2.5 border border-[#E7E0D2]/60 dark:border-white/[0.06]">
                      <div className="text-[10px] text-slate-400">Address</div>
                      <div className="font-semibold text-[#0A0E1A] dark:text-white truncate">
                        {partyAddress || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0B0E14] p-2.5 border border-[#E7E0D2]/60 dark:border-white/[0.06]">
                      <div className="text-[10px] text-slate-400">GST</div>
                      <div className="font-mono font-bold text-[#0A0E1A] dark:text-white truncate">
                        {partyGst || "—"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Footer Bar */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Prepared By
              </span>
              <input
                value={preparedBy}
                readOnly
                className="h-9 w-44 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white outline-none"
              />
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {isEdit && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDelete()}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs font-bold hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] dark:bg-[#F5C451] dark:hover:bg-[#e5b33d] text-[#0A0E1A] text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? "Saving..." : "Save"}</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {addPartyModalOpen && (
        <LedgerBookModal
          isOpen={addPartyModalOpen}
          onClose={() => setAddPartyModalOpen(false)}
          onPartyCreated={(created: Party) => {
            const addr = [created.addressLine1, created.addressLine2, created.city, created.state]
              .filter(Boolean)
              .join(", ");
            const opt: CuttingPartyOption = {
              id: created.id,
              partyName: created.partyName || "",
              mobile: created.phone || "",
              gstin: created.gstin || "",
              address: addr,
            };
            setParties((prev) => [...prev, opt]);
            setPartyId(opt.id);
            setPartyName(opt.partyName);
            setPartyMobile(opt.mobile || "");
            setPartyAddress(opt.address || "");
            setPartyGst(opt.gstin || "");
            setAddPartyModalOpen(false);
            setDrawerOpen(false);
          }}
        />
      )}
    </DashboardLayout>
  );
}
