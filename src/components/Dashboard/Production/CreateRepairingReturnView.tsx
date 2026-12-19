"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Copy,
  ListChecks,
  Printer,
  Save,
  Search,
  Shirt,
  Undo2,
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
  repairingReturnService,
  type RepairingReturnItemRow,
  type RepairingReturnPartyOption,
  type RepairingReturnPendingIssue,
  type RepairingReturnUserOption,
} from "./services/repairingReturn.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const cellInput =
  "h-8 w-full rounded-lg border border-[#E7E0D2] bg-white px-2.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function toNum(v: string | number | undefined | null): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export default function CreateRepairingReturnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || "";
  const isEdit = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [returnNo, setReturnNo] = useState("");
  const [returnDate, setReturnDate] = useState(todayIso());
  const [issueId, setIssueId] = useState<string | null>(null);
  const [issueNo, setIssueNo] = useState("");
  const [lotNo, setLotNo] = useState("");
  const [productSku, setProductSku] = useState("");

  const [parties, setParties] = useState<RepairingReturnPartyOption[]>([]);
  const [issues, setIssues] = useState<RepairingReturnPendingIssue[]>([]);
  const [users, setUsers] = useState<RepairingReturnUserOption[]>([]);

  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyGst, setPartyGst] = useState("");

  const [items, setItems] = useState<RepairingReturnItemRow[]>([]);
  const [preparedBy, setPreparedBy] = useState("");
  const [checkedBy, setCheckedBy] = useState("");
  const [remark, setRemark] = useState("");

  // Drawer & modals
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [issueSearch, setIssueSearch] = useState("");
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [penaltyItemId, setPenaltyItemId] = useState<string | null>(null);
  const [penaltyAmountInput, setPenaltyAmountInput] = useState("");
  const [penaltyReasonInput, setPenaltyReasonInput] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await repairingReturnService.getAll();
      setParties(data.parties || []);
      setIssues(data.issues || []);
      setUsers(data.users || []);

      if (editId) {
        const existing = (data.records || []).find((r) => r.id === editId);
        if (!existing) {
          toast.error("Repairing Return record not found.");
          router.push("/dashboard/production/repairing/return");
          return;
        }
        setReturnNo(existing.returnNo);
        setReturnDate(
          existing.returnDate
            ? new Date(existing.returnDate).toISOString().slice(0, 10)
            : todayIso()
        );
        setIssueId(existing.issueId || null);
        setIssueNo(existing.issueNo || "");
        setLotNo(existing.lotNo || "");
        setProductSku(existing.productSku || "");
        setSelectedPartyId(existing.partyId || "");
        setPartyName(existing.partyName || "");
        setPartyMobile(existing.partyMobile || "");
        setPartyAddress(existing.partyAddress || "");
        setPartyGst(existing.partyGst || "");
        setItems(Array.isArray(existing.items) ? existing.items : []);
        setPreparedBy(existing.preparedBy || data.preparedBy || "");
        setCheckedBy(existing.checkedBy || "");
        setRemark(existing.remark || "");
      } else {
        setReturnNo(data.nextReturnNo || "RPR/2026-2027/1");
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
    () => parties.map((p) => ({ value: p.id, label: p.partyName })),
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
      setPartyGst(found.gst || "");
    } else {
      setPartyName("");
      setPartyMobile("");
      setPartyAddress("");
      setPartyGst("");
    }
    setIssueId(null);
    setIssueNo("");
    setLotNo("");
    setProductSku("");
    setItems([]);
  };

  const handlePartyCreated = (newParty: Party) => {
    const opt: RepairingReturnPartyOption = {
      id: newParty.id || `party-${Date.now()}`,
      partyName: newParty.partyName || "",
      mobile: newParty.phone || "",
      gst: newParty.gstin || "",
      address: [
        newParty.addressLine1,
        newParty.addressLine2,
        newParty.city,
        newParty.state,
      ]
        .filter(Boolean)
        .join(", "),
    };
    setParties((prev) => [opt, ...prev]);
    setSelectedPartyId(opt.id);
    setPartyName(opt.partyName);
    setPartyMobile(opt.mobile);
    setPartyAddress(opt.address);
    setPartyGst(opt.gst);
    setLedgerModalOpen(false);
    toast.success("Party added.");
  };

  const partyIssues = useMemo(() => {
    const q = issueSearch.trim().toLowerCase();
    return issues.filter((iss) => {
      if (selectedPartyId && iss.partyId && iss.partyId !== selectedPartyId) return false;
      if (!selectedPartyId && partyName && iss.partyName !== partyName) return false;
      if (q) {
        const hay = `${iss.repairingNo} ${iss.lotNo} ${iss.productSku} ${iss.partyName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [issues, selectedPartyId, partyName, issueSearch]);

  const handleSelectIssue = (iss: RepairingReturnPendingIssue) => {
    setIssueId(iss.id);
    setIssueNo(iss.repairingNo);
    setLotNo(iss.lotNo || "");
    setProductSku(iss.productSku || "");
    if (iss.partyId && !selectedPartyId) {
      setSelectedPartyId(iss.partyId);
      setPartyName(iss.partyName || "");
    }

    const mappedItems: RepairingReturnItemRow[] = (iss.items || []).map((it, idx) => ({
      id: it.id || `rpr-item-${idx}-${Date.now()}`,
      bundleNo: it.size || `Bundle-${idx + 1}`,
      issueQty: Number(it.qty || 0),
      issuedRemark: it.remark || "",
      pendingQty: Number(it.qty || 0),
      receivedQty: 0,
      shortQty: 0,
      returnRemark: "",
      penaltyAmount: 0,
      penaltyReason: "",
    }));
    setItems(mappedItems);
    setPartyDrawerOpen(false);
    toast.success(`Loaded issue ${iss.repairingNo}`);
  };

  const updateRow = <K extends keyof RepairingReturnItemRow>(
    id: string,
    key: K,
    value: RepairingReturnItemRow[K]
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, [key]: value };
        updated.pendingQty = Number(
          Math.max(
            0,
            toNum(updated.issueQty) - toNum(updated.receivedQty) - toNum(updated.shortQty)
          ).toFixed(2)
        );
        return updated;
      })
    );
  };

  const openPenaltyModal = (row: RepairingReturnItemRow) => {
    setPenaltyItemId(row.id);
    setPenaltyAmountInput(String(row.penaltyAmount || 0));
    setPenaltyReasonInput(row.penaltyReason || "");
  };

  const savePenaltyModal = () => {
    if (!penaltyItemId) return;
    const amt = toNum(penaltyAmountInput);
    setItems((prev) =>
      prev.map((row) =>
        row.id === penaltyItemId
          ? { ...row, penaltyAmount: amt, penaltyReason: penaltyReasonInput.trim() }
          : row
      )
    );
    setPenaltyItemId(null);
    toast.success("Penalty updated. Click Save/Update to persist.");
  };

  const totals = useMemo(
    () =>
      items.reduce(
        (acc, r) => ({
          issueQty: acc.issueQty + Number(r.issueQty || 0),
          pendingQty: acc.pendingQty + Number(r.pendingQty || 0),
          receivedQty: acc.receivedQty + Number(r.receivedQty || 0),
          shortQty: acc.shortQty + Number(r.shortQty || 0),
        }),
        { issueQty: 0, pendingQty: 0, receivedQty: 0, shortQty: 0 }
      ),
    [items]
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
        issueId,
        issueNo,
        partyId: selectedPartyId || null,
        partyName,
        partyMobile,
        partyAddress,
        partyGst,
        lotNo,
        productSku,
        items,
        preparedBy,
        checkedBy,
        remark,
      };
      if (isEdit) {
        await repairingReturnService.update(editId, payload);
        toast.success("Repairing Return updated.");
      } else {
        await repairingReturnService.create(payload);
        toast.success("Repairing Return saved.");
      }
      router.push("/dashboard/production/repairing/return");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save record.");
    } finally {
      setSaving(false);
    }
  };

  const activePenaltyItem = useMemo(
    () => items.find((i) => i.id === penaltyItemId) || null,
    [items, penaltyItemId]
  );

  return (
    <DashboardLayout title="Return [ Repairing ]">
      <div className="space-y-4 pb-10">
        {/* Header */}
        <div
          className={`${panel} px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Undo2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {isEdit ? "Edit " : ""}Return [ Repairing ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Repairing Return
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/dashboard/production/repairing/return")}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-[#F4D37C]/30 bg-[#FAF8F3] dark:bg-[#1A160D] text-xs font-semibold text-[#8C6D1F] dark:text-[#F4D37C] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to List
            </button>
            <span className="inline-flex items-center h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-bold text-slate-800 dark:text-[#F4D37C]">
              {returnNo || "RPR/2026-2027/0"}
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

        {/* Sub-header Summary Chip */}
        <div className={`${panel} px-4 py-2.5 flex items-center justify-end`}>
          <button
            type="button"
            onClick={() => setPartyDrawerOpen(true)}
            className="inline-flex items-center gap-3 px-3.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#111827] border border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-center shrink-0">
              <Shirt className="w-4 h-4 text-[#E8C16D]" />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              {lotNo && (
                <div>
                  <div className="text-[10px] font-semibold text-slate-500">LOT NO.</div>
                  <div className="font-bold text-slate-900 dark:text-white">{lotNo}</div>
                </div>
              )}
              <div>
                <div className="text-[10px] font-semibold text-slate-500">SKU</div>
                <div className="font-bold text-slate-900 dark:text-white max-w-[140px] truncate">
                  {productSku || "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500">Party</div>
                <div className="font-bold underline decoration-[#E8C16D] text-slate-900 dark:text-white">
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
            {/* Return Table */}
            <div className={`${panel} overflow-hidden min-h-[540px] flex flex-col`}>
              <div className="overflow-x-auto flex-1 flex flex-col">
                <table className="w-full min-w-[1080px] table-fixed text-sm border-collapse flex-1 h-full">
                  <thead>
                    <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-sm font-bold uppercase tracking-wider text-[#8C6D1F] dark:text-[#F4D37C] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-left w-[5%]">No.</th>
                      <th className="py-2.5 px-3 text-left w-[11%]">Bundle No.</th>
                      <th className="py-2.5 px-3 text-right w-[10%]">Issue Qty.</th>
                      <th className="py-2.5 px-3 text-left w-[14%]">Issued Remark.</th>
                      <th className="py-2.5 px-3 text-right w-[11%]">Pending Qty.</th>
                      <th className="py-2.5 px-3 text-right w-[12%]">Recieved Qty.</th>
                      <th className="py-2.5 px-3 text-right w-[12%]">Short Qty.</th>
                      <th className="py-2.5 px-3 text-left w-[18%]">Return Remark.</th>
                      <th className="py-2.5 px-3 text-center w-[7%]">Penalty.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-36 text-center align-middle">
                          <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                              <ClipboardList className="w-5 h-5" />
                            </div>
                            <span className="text-sm font-medium">No data found</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      items.map((row, idx) => (
                        <tr key={row.id}>
                          <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                            {row.bundleNo || "-"}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            <div className="font-bold">{row.issueQty}</div>
                            <div className="text-[10px] text-slate-500">PCS</div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                            {row.issuedRemark || "-"}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            <div className="font-bold text-slate-900 dark:text-[#F4D37C]">
                              {row.pendingQty}
                            </div>
                            <div className="text-[10px] text-slate-500">PCS</div>
                          </td>
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                value={row.receivedQty || ""}
                                onChange={(e) =>
                                  updateRow(row.id, "receivedQty", toNum(e.target.value))
                                }
                                className={`${cellInput} text-sm text-right`}
                              />
                              <span className="text-[10px] text-slate-500 shrink-0">PCS</span>
                            </div>
                          </td>
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                value={row.shortQty || ""}
                                onChange={(e) =>
                                  updateRow(row.id, "shortQty", toNum(e.target.value))
                                }
                                className={`${cellInput} text-sm text-right text-rose-500`}
                              />
                              <span className="text-[10px] text-slate-500 shrink-0">PCS</span>
                            </div>
                          </td>
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={row.returnRemark}
                                onChange={(e) =>
                                  updateRow(row.id, "returnRemark", e.target.value)
                                }
                                placeholder="Return remark"
                                className={`${cellInput} text-sm`}
                              />
                              <button
                                type="button"
                                onClick={() => window.print()}
                                title="Print"
                                className="w-8 h-8 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-white/[0.04] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white shrink-0 cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => openPenaltyModal(row)}
                              title={
                                row.penaltyAmount > 0
                                  ? `Penalty: ₹${row.penaltyAmount}`
                                  : "Add Penalty"
                              }
                              className={`w-7 h-7 rounded-full border inline-flex items-center justify-center transition cursor-pointer ${
                                row.penaltyAmount > 0
                                  ? "border-rose-500 bg-rose-500 text-white"
                                  : "border-rose-500/40 bg-rose-500/15 text-rose-500 hover:bg-rose-500/25"
                              }`}
                            >
                              <ListChecks className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-slate-900 dark:text-white">
                      <td colSpan={2} className="py-2.5 px-3">
                        Total. {items.length}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        <span className="text-[10px] font-semibold text-slate-500 mr-1">
                          Sum.
                        </span>
                        {fmtQty(totals.issueQty)}
                      </td>
                      <td />
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        <span className="text-[10px] font-semibold text-slate-500 mr-1">
                          Sum.
                        </span>
                        {fmtQty(totals.pendingQty)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        <span className="text-[10px] font-semibold text-slate-500 mr-1">
                          Sum.
                        </span>
                        {fmtQty(totals.receivedQty)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-rose-500 whitespace-nowrap">
                        <span className="text-[10px] font-semibold text-slate-500 mr-1">
                          Sum.
                        </span>
                        {fmtQty(totals.shortQty)}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Footer Bar */}
            <div
              className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
            >
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                  Prepared By.
                  <input
                    type="text"
                    value={preparedBy}
                    onChange={(e) => setPreparedBy(e.target.value)}
                    placeholder="Prepared by"
                    className="h-9 w-40 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                  <span>Checked By.</span>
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

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Remark.
                  <input
                    type="text"
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    placeholder="Remark"
                    className="h-9 w-56 sm:w-72 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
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

            {/* Inline Slide-over Party Details Drawer */}
            <div
              className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/20 backdrop-blur-sm transition-opacity duration-300 dark:bg-black/60 ${
                partyDrawerOpen
                  ? "opacity-100 pointer-events-auto"
                  : "opacity-0 pointer-events-none"
              }`}
              onMouseDown={() => setPartyDrawerOpen(false)}
            />
            <aside
              className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-in-out overflow-hidden dark:border-white/[0.08] dark:bg-[#0B0E14] ${
                partyDrawerOpen
                  ? "translate-x-0 pointer-events-auto"
                  : "translate-x-full pointer-events-none"
              }`}
            >
              <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0 border-b border-[#E7E0D2]/60 dark:border-white/[0.06]">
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

              <div className="px-3 sm:px-6 pt-4 pb-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
                <div className="rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] p-3.5 sm:p-4 space-y-3.5 dark:border-white/[0.08] dark:bg-[#121620]">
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
                      <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                        <span className="text-[10px] text-slate-400">Address</span>
                        <p className="line-clamp-2 font-semibold mt-0.5">
                          {partyAddress || "—"}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#080B11]">
                        <span className="text-[10px] text-slate-400">GST</span>
                        <p className="truncate font-semibold mt-0.5">{partyGst || "—"}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {partyName && (
                  <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                    <div className="px-3 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-end gap-2 bg-[#FAF8F4] dark:bg-[#121620]">
                      <div className="relative flex-1 max-w-[240px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={issueSearch}
                          onChange={(e) => setIssueSearch(e.target.value)}
                          placeholder="Global search..."
                          className="h-8 w-full pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs outline-none focus:border-[#E8C16D]"
                        />
                      </div>
                    </div>

                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] uppercase text-[#8C6D1F] dark:text-[#F4D37C]">
                          <th className="py-2.5 px-3 text-left w-10">No.</th>
                          <th className="py-2.5 px-3 text-center w-14">Select.</th>
                          <th className="py-2.5 px-3 text-left">Lot No.</th>
                          <th className="py-2.5 px-3 text-left">Issue Srno.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                        {partyIssues.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-500">
                              No pending issues found
                            </td>
                          </tr>
                        ) : (
                          partyIssues.map((iss, idx) => {
                            const active = iss.id === issueId;
                            return (
                              <tr
                                key={iss.id}
                                className={active ? "bg-[#F4D37C]/10" : ""}
                              >
                                <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleSelectIssue(iss)}
                                    className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition cursor-pointer ${
                                      active
                                        ? "bg-[#F4D37C] text-[#111827]"
                                        : "bg-slate-200 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-[#F4D37C]/40"
                                    }`}
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                  </button>
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                                    <span>{iss.lotNo || "-"}</span>
                                    {iss.lotNo && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          void navigator.clipboard.writeText(iss.lotNo);
                                          toast.success(`Copied ${iss.lotNo}`);
                                        }}
                                        className="text-emerald-500 cursor-pointer"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    SKU. {iss.productSku || "-"}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                                  {iss.repairingNo}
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

      {/* Penalty Modal */}
      {activePenaltyItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-md rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#11151E] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Penalty Details
                </h3>
                <p className="text-xs text-slate-500">
                  Bundle: {activePenaltyItem.bundleNo || "-"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPenaltyItemId(null)}
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Penalty Amount (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={penaltyAmountInput}
                  onChange={(e) => setPenaltyAmountInput(e.target.value)}
                  className={cellInput}
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Reason / Note
                </label>
                <input
                  type="text"
                  value={penaltyReasonInput}
                  onChange={(e) => setPenaltyReasonInput(e.target.value)}
                  placeholder="Optional penalty reason"
                  className={cellInput}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPenaltyItemId(null)}
                className="h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={savePenaltyModal}
                className="h-9 px-4 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                Save Penalty
              </button>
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
