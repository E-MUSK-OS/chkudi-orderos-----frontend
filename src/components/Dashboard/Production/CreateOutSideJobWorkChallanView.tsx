"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  Eye,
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
import {
  outSideJobWorkChallanService,
  type OutSideJobWorkChallanBootstrap,
  type OutSideJobWorkChallanItem,
  type OutSideJobWorkPendingOrder,
} from "./services/outSideJobWorkChallan.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

function toDmy(d: Date): string {
  return `${String(d.getDate()).padStart(2, "0")}-${String(
    d.getMonth() + 1
  ).padStart(2, "0")}-${d.getFullYear()}`;
}

function fmtNum(n: number): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function CreateOutSideJobWorkChallanView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");

  const [bootstrap, setBootstrap] =
    useState<OutSideJobWorkChallanBootstrap | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [challanNo, setChallanNo] = useState("JWC/2026-2027/1");
  const [challanDate, setChallanDate] = useState(() => toDmy(new Date()));
  const [partyChallanNo, setPartyChallanNo] = useState("");
  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [preparedBy, setPreparedBy] = useState("");
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState("Pending");

  const [items, setItems] = useState<OutSideJobWorkChallanItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (editId) return;
    const timer = window.setTimeout(() => setDrawerOpen(true), 60);
    return () => window.clearTimeout(timer);
  }, [editId]);
  const [checkedOrderIds, setCheckedOrderIds] = useState<
    Record<string, boolean>
  >({});
  const [ledgerOpen, setLedgerOpen] = useState(false);

  const remarksRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = remarksRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(180, Math.max(40, el.scrollHeight))}px`;
  }, [remarks]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await outSideJobWorkChallanService.getAll();
        if (!active) return;
        setBootstrap(data);

        if (editId) {
          const rec = await outSideJobWorkChallanService.getById(editId);
          if (!active) return;
          setChallanNo(rec.challanNo);
          setChallanDate(rec.challanDate || toDmy(new Date()));
          setPartyChallanNo(rec.partyChallanNo || "");
          setSelectedPartyId(rec.partyId || "");
          setPreparedBy(rec.preparedBy || "");
          setRemarks(rec.remarks || "");
          setStatus(rec.status || "Pending");
          setItems(Array.isArray(rec.items) ? rec.items : []);
          setDrawerOpen(false);
        } else {
          setChallanNo(data.nextChallanNo || "JWC/2026-2027/1");
          if (data.preparedBy?.[0]?.name) {
            setPreparedBy(data.preparedBy[0].name);
          }
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Job Work Challan data"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [editId]);

  const parties = useMemo(() => bootstrap?.parties || [], [bootstrap]);
  const selectedParty = useMemo(
    () => parties.find((p) => p.id === selectedPartyId) || null,
    [parties, selectedPartyId]
  );

  const partyPendingOrders = useMemo(() => {
    if (!selectedPartyId) return [];
    return (bootstrap?.pendingOrders || []).filter(
      (o) =>
        o.partyId === selectedPartyId ||
        (selectedParty &&
          o.partyName.toLowerCase() === selectedParty.name.toLowerCase())
    );
  }, [bootstrap, selectedPartyId, selectedParty]);

  const totalQty = useMemo(
    () => items.reduce((s, it) => s + Number(it.qty || 0), 0),
    [items]
  );

  const handleLoadCheckedOrders = () => {
    const picked = partyPendingOrders.filter((o) => checkedOrderIds[o.id]);
    if (picked.length === 0) {
      toast.info("Select at least one pending order.");
      return;
    }

    const newRows: OutSideJobWorkChallanItem[] = [];
    picked.forEach((ord: OutSideJobWorkPendingOrder) => {
      const ordItems =
        Array.isArray(ord.items) && ord.items.length > 0
          ? ord.items
          : [
              {
                lotNo: ord.lotNo,
                productSku: ord.productSku,
                size: "",
                hsnCode: "",
                orderQty: ord.orderQty,
                receivedQty: ord.receivedQty,
                rate: 0,
                unit: "PCS",
              },
            ];

      ordItems.forEach((oi) => {
        const orderQty = Number(oi.orderQty ?? ord.orderQty ?? 0);
        const alreadyRec = Number(oi.receivedQty ?? ord.receivedQty ?? 0);
        const remQty = Math.max(0, orderQty - alreadyRec);
        const rate = Number(oi.rate || 0);
        newRows.push({
          orderId: ord.id,
          orderNo: ord.orderNo,
          lotNo: String(oi.lotNo || ord.lotNo || ""),
          productSku: String(oi.productSku || oi.sku || ord.productSku || ""),
          size: String(oi.size || ""),
          hsnCode: String(oi.hsnCode || ""),
          orderQty,
          qty: remQty,
          shortQty: 0,
          rate,
          amount: Number((remQty * rate).toFixed(2)),
          unit: String(oi.unit || "PCS").toUpperCase(),
          partyChallanNo: partyChallanNo || "",
        });
      });
    });

    setItems((prev) => [...prev, ...newRows]);
    setCheckedOrderIds({});
    setDrawerOpen(false);
  };

  const handleAddEmptyRow = () => {
    setItems((prev) => [
      ...prev,
      {
        orderNo: "",
        lotNo: "",
        productSku: "",
        size: "",
        hsnCode: "",
        orderQty: 0,
        qty: 0,
        shortQty: 0,
        rate: 0,
        amount: 0,
        unit: "PCS",
        partyChallanNo: partyChallanNo || "",
      },
    ]);
  };

  const updateItem = (
    idx: number,
    patch: Partial<OutSideJobWorkChallanItem>
  ) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        next.amount = Number(
          (Number(next.qty || 0) * Number(next.rate || 0)).toFixed(2)
        );
        return next;
      })
    );
  };

  const handleSave = async () => {
    if (!selectedPartyId || !selectedParty) {
      toast.error("Please select a party.");
      setDrawerOpen(true);
      return;
    }
    if (items.length === 0) {
      toast.error("Please add at least one item.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        challanNo,
        challanDate: challanDate || toDmy(new Date()),
        partyChallanNo,
        partyId: selectedParty.id,
        partyName: selectedParty.name,
        partyMobile: selectedParty.mobile || "",
        partyAddress: selectedParty.address || "",
        partyGst: selectedParty.gst || "",
        preparedBy,
        remarks,
        status,
        totalQty,
        items,
      };
      if (editId) {
        await outSideJobWorkChallanService.update(editId, payload);
        toast.success(`Updated ${challanNo}`);
      } else {
        await outSideJobWorkChallanService.create(payload);
        toast.success(`Created ${challanNo}`);
      }
      router.push("/dashboard/production/out-side/job-work/challan");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save Job Work Challan"
      );
    } finally {
      setSaving(false);
    }
  };

  const refreshParties = async () => {
    try {
      const data = await outSideJobWorkChallanService.getAll();
      setBootstrap(data);
    } catch {
      // ignore
    }
  };

  return (
    <DashboardLayout title="Challan [ Job Work ]">
      <div className="flex flex-col gap-3 min-h-[calc(100vh-110px)]">
        {/* Top Header */}
        <div
          className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
        >
          <h1 className="text-base sm:text-lg font-bold text-[#111827] dark:text-white">
            Challan [ Job Work ]
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/out-side/job-work/challan")
              }
              className="inline-flex items-center gap-1.5 h-9 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] px-4 text-xs font-bold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to List</span>
            </button>
            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] text-xs font-bold">
              {challanNo}
            </span>
            <div className="w-44">
              <DatePicker
                value={challanDate}
                onChange={(_, str) => setChallanDate(str || "")}
                placeholder="Challan Date"
              />
            </div>
          </div>
        </div>

        {/* Sub-Header Controls */}
        <div
          className={`${panel} px-4 py-2.5 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap">Party Challan No</span>
              <input
                type="text"
                value={partyChallanNo}
                onChange={(e) => setPartyChallanNo(e.target.value)}
                placeholder="Party Challan No"
                className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap">Status</span>
              <div className="w-32">
                <ThemeSelectDropdown
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "Pending", label: "Pending" },
                    { value: "Completed", label: "Completed" },
                    { value: "Invoiced", label: "Invoiced" },
                  ]}
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{selectedParty ? selectedParty.name : "Select Party"}</span>
            </button>
            <input
              type="text"
              readOnly
              value={selectedParty?.gst ? selectedParty.gst.slice(0, 2) : ""}
              className="h-9 w-12 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-center text-xs font-bold text-[#111827] dark:text-white"
            />
            <span className="text-slate-400 font-bold">-</span>
            <input
              type="text"
              readOnly
              value={selectedParty?.gst || "-"}
              className="h-9 w-40 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3 text-xs font-semibold text-[#111827] dark:text-white"
            />
          </div>
        </div>

        {/* Main Workspace Card (Table + Footer + Inline Slide-over Drawer) */}
        <div
          className={`${panel} relative flex-1 min-h-[480px] flex flex-col justify-between overflow-hidden`}
        >
          <div className="flex flex-col flex-1 min-h-0">
            <div className="px-4 py-2.5 border-b border-[#EFE9DC] dark:border-white/[0.07] flex items-center justify-between">
              <span className="text-xs font-semibold text-[#111827] dark:text-white">
                Challan Items
              </span>
              <button
                type="button"
                onClick={handleAddEmptyRow}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>
            </div>

            <div className="overflow-x-auto flex-1">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] text-[11px] uppercase tracking-wider font-bold text-[#B88728] dark:text-[#E8C16D] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                  <th className="px-3 py-3 text-left w-10">No.</th>
                  <th className="px-3 py-3 text-left">Order No.</th>
                  <th className="px-3 py-3 text-left">Lot No.</th>
                  <th className="px-3 py-3 text-left">Product SKU.</th>
                  <th className="px-3 py-3 text-left">Size.</th>
                  <th className="px-3 py-3 text-left">HSN Code.</th>
                  <th className="px-3 py-3 text-right">Order Qty.</th>
                  <th className="px-3 py-3 text-right">Return Qty.</th>
                  <th className="px-3 py-3 text-right">Short Qty.</th>
                  <th className="px-3 py-3 text-right">Rate.</th>
                  <th className="px-3 py-3 text-right">Amt.</th>
                  <th className="px-3 py-3 text-center w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC] dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={12}
                      className="py-14 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]"
                    >
                      Loading...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-14 text-center">
                      <div className="flex flex-col items-center gap-2 text-[#6B7280] dark:text-[#9CA3AF]">
                        <ClipboardList className="w-8 h-8 opacity-40" />
                        <span className="text-xs font-medium">
                          No data available
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  items.map((row, idx) => (
                    <tr key={`row-${idx}`}>
                      <td className="px-3 py-2 text-[#6B7280] dark:text-[#9CA3AF]">
                        {idx + 1}
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={row.orderNo || ""}
                          onChange={(e) =>
                            updateItem(idx, { orderNo: e.target.value })
                          }
                          className="h-8 w-28 px-2 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={row.lotNo}
                          onChange={(e) =>
                            updateItem(idx, { lotNo: e.target.value })
                          }
                          className="h-8 w-24 px-2 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={row.productSku}
                          onChange={(e) =>
                            updateItem(idx, { productSku: e.target.value })
                          }
                          className="h-8 w-40 px-2 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={row.size}
                          onChange={(e) =>
                            updateItem(idx, { size: e.target.value })
                          }
                          className="h-8 w-16 px-2 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={row.hsnCode}
                          onChange={(e) =>
                            updateItem(idx, { hsnCode: e.target.value })
                          }
                          className="h-8 w-20 px-2 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          value={row.orderQty ?? 0}
                          onChange={(e) =>
                            updateItem(idx, {
                              orderQty: Number(e.target.value || 0),
                            })
                          }
                          className="h-8 w-20 px-2 text-right rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          value={row.qty}
                          onChange={(e) =>
                            updateItem(idx, {
                              qty: Number(e.target.value || 0),
                            })
                          }
                          className="h-8 w-20 px-2 text-right rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          value={row.shortQty}
                          onChange={(e) =>
                            updateItem(idx, {
                              shortQty: Number(e.target.value || 0),
                            })
                          }
                          className="h-8 w-16 px-2 text-right rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          value={row.rate}
                          onChange={(e) =>
                            updateItem(idx, {
                              rate: Number(e.target.value || 0),
                            })
                          }
                          className="h-8 w-20 px-2 text-right rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                        ₹ {fmtNum(row.amount)}
                      </td>
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#111827] dark:text-white">
                  <td colSpan={7} className="px-4 py-2.5 text-right">
                    Total Qty:
                  </td>
                  <td className="px-3 py-2.5 text-right">{fmtNum(totalQty)}</td>
                  <td colSpan={4}></td>
                </tr>
              </tfoot>
            </table>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-[#EFE9DC] dark:border-white/[0.08] px-5 py-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 flex-1 min-w-[260px]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#4B5563] dark:text-[#D1D5DB]">
                  Prepared By
                </span>
                <input
                  type="text"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  placeholder="Prepared By"
                  className="h-9 w-44 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <span className="text-xs font-semibold text-[#4B5563] dark:text-[#D1D5DB]">
                  Remarks
                </span>
                <textarea
                  ref={remarksRef}
                  rows={1}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter any remarks or notes here."
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] resize-none overflow-hidden focus:outline-none focus:border-[#E8C16D]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] disabled:opacity-60 text-[#111827] px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Saving..." : editId ? "Update" : "Save"}</span>
            </button>
          </div>

          {/* Inline Slide-over Party Details & Pending Orders Drawer */}
          <div
            className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/20 backdrop-blur-sm transition-opacity duration-300 dark:bg-black/60 ${
              drawerOpen
                ? "opacity-100 pointer-events-auto"
                : "opacity-0 pointer-events-none"
            }`}
            onMouseDown={() => setDrawerOpen(false)}
          />
          <aside
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-in-out overflow-hidden dark:border-white/[0.08] dark:bg-[#0B0E14] ${
              drawerOpen
                ? "translate-x-0 pointer-events-auto"
                : "translate-x-full pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0 border-b border-[#E7E0D2]/60 dark:border-white/[0.06]">
              <h2 className="text-sm sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">
                Party Details &amp; Pending Orders
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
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
                    onChange={setSelectedPartyId}
                    options={[
                      { value: "", label: "Select..." },
                      ...parties.map((p) => ({
                        value: p.id,
                        label: p.name,
                      })),
                    ]}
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
                        {selectedParty?.name || "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                      <span className="text-[10px] text-slate-400">Mobile</span>
                      <p className="truncate font-bold mt-0.5 text-[#0A0E1A] dark:text-white">
                        {selectedParty?.mobile || "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                      <span className="text-[10px] text-slate-400">
                        Address
                      </span>
                      <p className="line-clamp-2 font-semibold mt-0.5 text-[#0A0E1A] dark:text-white">
                        {selectedParty?.address || "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                      <span className="text-[10px] text-slate-400">GST</span>
                      <p className="truncate font-semibold mt-0.5 text-[#0A0E1A] dark:text-white">
                        {selectedParty?.gst || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pending Orders Table */}
              <div className="rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] dark:border-white/[0.08] dark:bg-[#121620] overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase text-[#B88728] dark:text-[#E8C16D]">
                      <th className="py-2 px-3 text-center w-10">No.</th>
                      <th className="py-2 px-2 text-center w-8" />
                      <th className="py-2 px-3 text-left">Order No.</th>
                      <th className="py-2 px-3 text-left">
                        Lot &amp; Product SKU.
                      </th>
                      <th className="py-2 px-3 text-right">Pending Qty.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {partyPendingOrders.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500">
                            <div className="w-10 h-10 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                              <ClipboardList className="w-4 h-4" />
                            </div>
                            <span className="text-xs font-medium">
                              No pending Orders
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      partyPendingOrders.map((ord, idx) => (
                        <tr key={ord.id}>
                          <td className="py-2.5 px-3 text-center text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(checkedOrderIds[ord.id])}
                              onChange={() =>
                                setCheckedOrderIds((prev) => ({
                                  ...prev,
                                  [ord.id]: !prev[ord.id],
                                }))
                              }
                              className="rounded border-slate-400 cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-[#111827] dark:text-white">
                            {ord.orderNo}
                          </td>
                          <td className="py-2.5 px-3 text-[#4B5563] dark:text-[#D1D5DB]">
                            {ord.lotNo || "-"} / {ord.productSku || "-"}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-[#111827] dark:text-white">
                            {fmtNum(ord.pendingQty)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                <div className="p-2.5 border-t border-[#E7E0D2] dark:border-white/[0.08] flex justify-end">
                  <button
                    type="button"
                    onClick={handleLoadCheckedOrders}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] px-4 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>OK</span>
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <LedgerBookModal
        isOpen={ledgerOpen}
        onClose={() => setLedgerOpen(false)}
        onPartyCreated={(createdParty) => {
          setSelectedPartyId(createdParty.id);
          setLedgerOpen(false);
          void refreshParties();
        }}
      />
    </DashboardLayout>
  );
}
