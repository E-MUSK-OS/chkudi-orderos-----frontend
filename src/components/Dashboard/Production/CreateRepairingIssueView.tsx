"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  Plus,
  Save,
  ScanBarcode,
  Trash2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  repairingIssueService,
  type RepairingIssueItemRow,
  type RepairingPartyOption,
  type RepairingProductOption,
  type RepairingUserOption,
} from "./services/repairingIssue.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const cellInput =
  "h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";

const DEPARTMENT_OPTIONS = [
  { value: "Stitching", label: "Stitching" },
  { value: "Cutting", label: "Cutting" },
  { value: "Pre Stitching", label: "Pre Stitching" },
  { value: "Pre Finishing", label: "Pre Finishing" },
  { value: "Finishing", label: "Finishing" },
];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function toNum(v: string | number | undefined | null): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function makeEmptyRow(): RepairingIssueItemRow {
  return {
    id: `rpi-item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    size: "",
    qty: 0,
    remark: "",
  };
}

export default function CreateRepairingIssueView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || "";
  const isScanMode = searchParams.get("mode") === "scan";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [repairingNo, setRepairingNo] = useState("");
  const [issueDate, setIssueDate] = useState(todayIso());
  const [department, setDepartment] = useState("Stitching");
  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [productId, setProductId] = useState("");
  const [productSku, setProductSku] = useState("");
  const [lotNo, setLotNo] = useState("");
  const [scanInput, setScanInput] = useState("");
  const [fromDepartment, setFromDepartment] = useState("");
  const [toDepartment, setToDepartment] = useState("");
  const [scanAction, setScanAction] = useState<"Accept" | "Remove">("Accept");

  const [items, setItems] = useState<RepairingIssueItemRow[]>([]);
  const [issueBy, setIssueBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");
  const [expRequiredDate, setExpRequiredDate] = useState(todayIso());
  const [remark, setRemark] = useState("");

  const [parties, setParties] = useState<RepairingPartyOption[]>([]);
  const [products, setProducts] = useState<RepairingProductOption[]>([]);
  const [users, setUsers] = useState<RepairingUserOption[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await repairingIssueService.getAll();
      setParties(data.parties || []);
      setProducts(data.products || []);
      setUsers(data.users || []);

      if (editId) {
        const existing = (data.records || []).find((r) => r.id === editId);
        if (!existing) {
          toast.error("Repairing Issue record not found.");
          router.push("/dashboard/production/repairing/issue");
          return;
        }
        setRepairingNo(existing.repairingNo);
        setIssueDate(
          existing.issueDate
            ? new Date(existing.issueDate).toISOString().slice(0, 10)
            : todayIso()
        );
        setDepartment(existing.department || "Stitching");
        setPartyId(existing.partyId || "");
        setPartyName(existing.partyName || "");
        setProductId(existing.productId || "");
        setProductSku(existing.productSku || "");
        setLotNo(existing.lotNo || "");
        setItems(Array.isArray(existing.items) ? existing.items : []);
        setIssueBy(existing.issueBy || "");
        setCheckedBy(existing.checkedBy || "");
        setExpRequiredDate(
          existing.expRequiredDate
            ? new Date(existing.expRequiredDate).toISOString().slice(0, 10)
            : todayIso()
        );
        setRemark(existing.remark || "");
      } else {
        setRepairingNo(data.nextRepairingNo || "RPI/2026-2027/1");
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

  const partyOptions = useMemo(
    () => parties.map((p) => ({ value: p.id, label: p.partyName })),
    [parties]
  );

  const productOptions = useMemo(
    () =>
      products.map((p) => ({
        value: p.id,
        label: p.sku || p.productName,
      })),
    [products]
  );

  const userOptions = useMemo(
    () =>
      users.map((u) => ({
        value: u.name,
        label: u.username && u.username !== u.name ? `${u.name} (${u.username})` : u.name,
      })),
    [users]
  );

  const handleScanEnter = () => {
    const code = scanInput.trim();
    if (!code) return;
    if (!fromDepartment || !toDepartment) {
      toast.error("Select both From Department and To Department first.");
      return;
    }
    setScanInput("");
    setLotNo(code);

    if (scanAction === "Remove") {
      setItems((prev) => {
        const idx = prev.findIndex(
          (r) => r.remark === code || r.size === code || r.remark === `Scanned: ${code}`
        );
        if (idx === -1) {
          toast.error(`Barcode ${code} not found in list.`);
          return prev;
        }
        const target = prev[idx];
        if (target.qty > 1) {
          const next = [...prev];
          next[idx] = { ...target, qty: target.qty - 1 };
          toast.success(`Removed 1 qty of ${code}`);
          return next;
        }
        toast.success(`Removed barcode ${code}`);
        return prev.filter((_, i) => i !== idx);
      });
      return;
    }

    setItems((prev) => {
      const idx = prev.findIndex(
        (r) => r.remark === code || r.remark === `Scanned: ${code}`
      );
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        toast.success(`Incremented ${code} to qty ${next[idx].qty}`);
        return next;
      }
      toast.success(`Scanned ${code}`);
      return [
        ...prev,
        { id: `scan-${Date.now()}`, size: "FreeSize", qty: 1, remark: code },
      ];
    });
  };

  const updateRow = <K extends keyof RepairingIssueItemRow>(
    id: string,
    key: K,
    value: RepairingIssueItemRow[K]
  ) => {
    setItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [key]: value } : row))
    );
  };

  const handleSave = async () => {
    const effectivePartyName =
      isScanMode && !isEdit
        ? partyName.trim() || `${fromDepartment || "Department"} → ${toDepartment || "Repairing"}`
        : partyName.trim();
    if (!effectivePartyName) {
      toast.error("Select a party before saving.");
      return;
    }
    const totalQty = items.reduce((s, r) => s + toNum(r.qty), 0);
    if (items.length === 0 || totalQty <= 0) {
      toast.error("Add at least one row with Qty > 0.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        repairingNo,
        issueDate,
        sourceType: isScanMode && !isEdit ? fromDepartment || "Scan" : "Stock In",
        department: isScanMode && !isEdit ? toDepartment || department : department,
        partyId: partyId || null,
        partyName: effectivePartyName,
        productId: productId || null,
        productSku,
        lotNo,
        items,
        expRequiredDate: expRequiredDate || null,
        issueBy,
        checkedBy,
        remark,
      };
      if (isEdit) {
        await repairingIssueService.update(editId, payload);
        toast.success("Repairing Issue updated.");
      } else {
        await repairingIssueService.create(payload);
        toast.success("Repairing Issue saved.");
      }
      router.push("/dashboard/production/repairing/issue");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save record.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Issue [ Repairing ]">
      <div className="space-y-4 pb-10">
        {/* Header Card */}
        <div
          className={`${panel} px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {isEdit ? "Edit " : ""}Issue [ Repairing ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                From StockIn Products Only
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/dashboard/production/repairing/issue")}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-[#F4D37C]/30 bg-[#FAF8F3] dark:bg-[#1A160D] text-xs font-semibold text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to List
            </button>
            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-bold text-slate-800 dark:text-[#F4D37C]">
              {repairingNo || "RPI/2026-2027/0"}
            </span>
            <div className="w-40">
              <DatePicker
                allowInput
                value={issueDate}
                onChange={(_, str) => setIssueDate(str || todayIso())}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-full"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className={`${panel} py-16 text-center text-xs text-slate-500`}>
            Loading form data...
          </div>
        ) : isScanMode && !isEdit ? (
          <>
            {/* Scan Mode Top Strip */}
            <div className={`${panel} p-4 flex flex-wrap items-end gap-3`}>
              <div className="w-48">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                  From Department
                </div>
                <ThemeSelectDropdown
                  value={fromDepartment}
                  onChange={setFromDepartment}
                  options={[
                    { value: "Stock In", label: "Stock In" },
                    ...DEPARTMENT_OPTIONS,
                  ]}
                  placeholder="Select from department"
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 sm:h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              <div className="w-48">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                  To Department
                </div>
                <ThemeSelectDropdown
                  value={toDepartment}
                  onChange={setToDepartment}
                  options={DEPARTMENT_OPTIONS}
                  placeholder="Select to department"
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 sm:h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              <div className="w-56">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Scan Barcode
                </div>
                <div className="relative">
                  <ScanBarcode className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleScanEnter();
                      }
                    }}
                    placeholder="Scan barcode"
                    autoFocus
                    className="h-9 w-full pl-8 pr-3 rounded-xl border border-[#E7E0D2] bg-white text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </div>
              </div>

              <div className="inline-flex h-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] p-0.5">
                <button
                  type="button"
                  onClick={() => setScanAction("Accept")}
                  className={`px-3.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    scanAction === "Accept"
                      ? "bg-[#F4D37C] text-[#111827] shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => setScanAction("Remove")}
                  className={`px-3.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    scanAction === "Remove"
                      ? "bg-rose-500 text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Remove
                </button>
              </div>
            </div>

            {/* Scan Mode Rows / Empty Panel */}
            <div className={`${panel} overflow-hidden min-h-[260px] flex flex-col`}>
              {items.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-10">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Select departments and scan a barcode to start adding repairing rows.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                        <th className="py-2.5 px-3 text-left w-12">No.</th>
                        <th className="py-2.5 px-3 text-left">Barcode / Lot No.</th>
                        <th className="py-2.5 px-3 text-left w-40">Size.</th>
                        <th className="py-2.5 px-3 text-right w-28">Qty.</th>
                        <th className="py-2.5 px-2 w-12" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                      {items.map((row, idx) => (
                        <tr key={row.id}>
                          <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                          <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                            {row.remark || "-"}
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.size}
                              onChange={(e) => updateRow(row.id, "size", e.target.value)}
                              className={cellInput}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.qty || ""}
                              onChange={(e) =>
                                updateRow(row.id, "qty", toNum(e.target.value))
                              }
                              className={`${cellInput} text-right`}
                            />
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setItems((prev) => prev.filter((r) => r.id !== row.id))
                              }
                              className="w-7 h-7 rounded-lg text-rose-500 hover:bg-rose-500/10 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer Bar */}
            <div
              className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
            >
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                  <span className="whitespace-nowrap">Remark.</span>
                  <input
                    type="text"
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    placeholder="Remark"
                    className="h-9 w-48 sm:w-56 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                  <span className="whitespace-nowrap">Issue By.</span>
                  <div className="w-40 min-w-0">
                    <ThemeSelectDropdown
                      value={issueBy}
                      onChange={setIssueBy}
                      options={userOptions}
                      placeholder="Select ..."
                      usePortal
                      className="w-full"
                      buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold overflow-hidden dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                  <span className="whitespace-nowrap">Checked By.</span>
                  <div className="w-40 min-w-0">
                    <ThemeSelectDropdown
                      value={checkedBy}
                      onChange={setCheckedBy}
                      options={userOptions}
                      placeholder="Select ..."
                      usePortal
                      className="w-full"
                      buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold overflow-hidden dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                  <span className="whitespace-nowrap">Exp. Required Date.</span>
                  <div className="w-40">
                    <DatePicker
                      allowInput
                      value={expRequiredDate}
                      onChange={(_, str) => setExpRequiredDate(str || todayIso())}
                      placeholder="YYYY-MM-DD"
                      dateFormat="yyyy-MM-dd"
                      className="w-full"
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
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Top Selection Strip + Items Table */}
            <div className={`${panel} overflow-hidden`}>
              <div className="p-4 border-b border-[#E7E0D2] dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                <div>
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    From
                  </div>
                  <div className="h-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3 flex items-center text-xs font-bold text-slate-900 dark:text-white">
                    Stock In
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    To Department
                  </div>
                  <ThemeSelectDropdown
                    value={department}
                    onChange={setDepartment}
                    options={DEPARTMENT_OPTIONS}
                    usePortal
                    className="w-full"
                    buttonClassName="h-9 sm:h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Select Party
                  </div>
                  <ThemeSelectDropdown
                    value={partyId}
                    onChange={(val) => {
                      setPartyId(val);
                      const found = parties.find((p) => p.id === val);
                      setPartyName(found?.partyName || "");
                    }}
                    options={partyOptions}
                    placeholder="Select party..."
                    searchable
                    usePortal
                    className="w-full"
                    buttonClassName="h-9 sm:h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Select Product
                  </div>
                  <ThemeSelectDropdown
                    value={productId}
                    onChange={(val) => {
                      setProductId(val);
                      const found = products.find((p) => p.id === val);
                      setProductSku(found?.sku || found?.productName || "");
                    }}
                    options={productOptions}
                    placeholder="Select product..."
                    searchable
                    usePortal
                    className="w-full"
                    buttonClassName="h-9 sm:h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Select Lot
                  </div>
                  <input
                    type="text"
                    value={lotNo}
                    onChange={(e) => setLotNo(e.target.value)}
                    placeholder="Enter lot no..."
                    className="h-9 w-full rounded-xl border border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </div>
              </div>

              {/* Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-sm font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                      <th className="py-2.5 px-3 text-left w-12">No.</th>
                      <th className="py-2.5 px-3 text-left w-48">Size.</th>
                      <th className="py-2.5 px-3 text-right w-36">Qty.</th>
                      <th className="py-2.5 px-3 text-left">Remark.</th>
                      <th className="py-2.5 px-2 w-12" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-14 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500">
                            <ClipboardList className="w-8 h-8 text-[#B8860B]/70 dark:text-[#F4D37C]/70" />
                            <span className="text-sm font-medium">No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      items.map((row, idx) => (
                        <tr key={row.id}>
                          <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.size}
                              onChange={(e) =>
                                updateRow(row.id, "size", e.target.value)
                              }
                              placeholder="e.g. L, XL, 32"
                              className={`${cellInput} text-sm`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={row.qty || ""}
                              onChange={(e) =>
                                updateRow(row.id, "qty", toNum(e.target.value))
                              }
                              className={`${cellInput} text-sm text-right`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.remark}
                              onChange={(e) =>
                                updateRow(row.id, "remark", e.target.value)
                              }
                              placeholder="Remark"
                              className={`${cellInput} text-sm`}
                            />
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setItems((prev) => prev.filter((r) => r.id !== row.id))
                              }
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

              <div className="px-4 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setItems((prev) => [...prev, makeEmptyRow()])}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-[#F4D37C]/50 bg-[#F4D37C]/15 text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] text-xs font-semibold transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>

            {/* Footer Bar */}
            <div
              className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
            >
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                  <span className="whitespace-nowrap">Issue By.</span>
                  <div className="w-44 min-w-0">
                    <ThemeSelectDropdown
                      value={issueBy}
                      onChange={setIssueBy}
                      options={userOptions}
                      placeholder="Select ..."
                      usePortal
                      className="w-full"
                      buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold overflow-hidden dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                  <span className="whitespace-nowrap">Checked By.</span>
                  <div className="w-44 min-w-0">
                    <ThemeSelectDropdown
                      value={checkedBy}
                      onChange={setCheckedBy}
                      options={userOptions}
                      placeholder="Select ..."
                      usePortal
                      className="w-full"
                      buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold overflow-hidden dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span className="whitespace-nowrap">Exp. Required Date.</span>
                  <div className="w-40">
                    <DatePicker
                      allowInput
                      value={expRequiredDate}
                      onChange={(_, str) => setExpRequiredDate(str || todayIso())}
                      placeholder="YYYY-MM-DD"
                      dateFormat="yyyy-MM-dd"
                      className="w-full"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span className="whitespace-nowrap">Remark.</span>
                  <input
                    type="text"
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    placeholder="Remark"
                    className="h-9 w-48 sm:w-64 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </label>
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
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
