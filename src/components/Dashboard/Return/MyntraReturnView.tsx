"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import SearchBar from "@/components/ui/SearchBar";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { getMarketplaceAccounts } from "@/services/marketplaceAccount/marketplaceAccount.service";
import type { MarketplaceAccount } from "@/services/marketplaceAccount/marketplaceAccount.types";
import {
  extractMyntraReturnsFromResponse,
  myntraReturnService,
  type MyntraReturnRecord,
} from "./services/myntraReturn.service";
import { Download, FileText, Loader2, RefreshCw, RotateCcw, Store, Upload, Zap } from "lucide-react";
import { toast } from "sonner";

export default function MyntraReturnView() {
  const [accounts, setAccounts] = useState<MarketplaceAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>("ALL");
  const [selectedReturnType, setSelectedReturnType] = useState<
    "ALL" | "RTV" | "RTO"
  >("ALL");
  const [returnsList, setReturnsList] = useState<MyntraReturnRecord[]>([]);
  const [returnIdInput, setReturnIdInput] = useState("");
  const [search, setSearch] = useState("");
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(true);
  const [isFetchingReturns, setIsFetchingReturns] = useState(false);

  const [creditNoteModalOpen, setCreditNoteModalOpen] = useState(false);
  const [creditNoteTitle, setCreditNoteTitle] = useState("");
  const [creditNoteData, setCreditNoteData] = useState<unknown>(null);
  const [isLoadingCreditNote, setIsLoadingCreditNote] = useState(false);

  const [mockModalOpen, setMockModalOpen] = useState(false);
  const [mockMode, setMockMode] = useState<"rto" | "rtv" | "rtoUpdate" | "rtvUpdate">("rto");
  const [mockPacketOrReturnKey, setMockPacketOrReturnKey] = useState("");
  const [mockOrderId, setMockOrderId] = useState("");
  const [mockOrderLineId, setMockOrderLineId] = useState("");
  const [isSubmittingMock, setIsSubmittingMock] = useState(false);

  useEffect(() => {
    let active = true;
    setIsLoadingAccounts(true);
    getMarketplaceAccounts()
      .then((res) => {
        if (!active) return;
        const all = Array.isArray(res?.data) ? res.data : [];
        const myntraAccounts = all.filter((acc) => {
          const code = String(acc.marketplace?.marketplaceCode || "").toUpperCase();
          const name = String(acc.marketplace?.marketplaceName || "").toLowerCase();
          return code === "MYNTRA" || name.includes("myntra");
        });
        setAccounts(myntraAccounts);
      })
      .catch(() => {
        if (active) setAccounts([]);
      })
      .finally(() => {
        if (active) setIsLoadingAccounts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchReturnsForSelection = useCallback(async (overrideReturnId?: string) => {
    const cleanReturnId = (
      typeof overrideReturnId === "string" ? overrideReturnId : returnIdInput
    ).trim();
    if (!cleanReturnId) {
      toast.error("Please enter a Return ID (e.g. cou_<packetId> or RTV return ID) to fetch from Myntra API.");
      return;
    }

    const targetAccounts =
      selectedAccountId === "ALL"
        ? accounts
        : accounts.filter((a) => a.id === selectedAccountId);

    if (targetAccounts.length === 0) {
      setReturnsList([]);
      return;
    }

    setIsFetchingReturns(true);
    try {
      const results = await Promise.allSettled(
        targetAccounts.map(async (acc) => {
          const accLabel =
            acc.displayName || acc.sellerName || acc.sellerCode || "Myntra";
          const res = await myntraReturnService.fetchReturnRecon(
            { id: cleanReturnId },
            acc.id
          );
          return extractMyntraReturnsFromResponse(res, accLabel, acc.id);
        })
      );

      const combined: MyntraReturnRecord[] = [];
      let hadError = false;
      let firstError = "";

      for (const r of results) {
        if (r.status === "fulfilled") {
          combined.push(...r.value);
        } else {
          hadError = true;
          if (!firstError && r.reason instanceof Error) {
            firstError = r.reason.message;
          }
        }
      }

      setReturnsList(combined);
      if (hadError && combined.length === 0 && firstError) {
        toast.error(firstError);
      }
    } finally {
      setIsFetchingReturns(false);
    }
  }, [accounts, selectedAccountId, returnIdInput]);

  const accountOptions = useMemo(
    () => [
      { value: "ALL", label: "All Myntra Accounts" },
      ...accounts.map((acc) => ({
        value: acc.id,
        label: acc.displayName || acc.sellerName || acc.sellerCode || acc.id,
      })),
    ],
    [accounts]
  );

  const filteredReturns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return returnsList.filter((r) => {
      if (selectedReturnType !== "ALL") {
        const t = r.returnType.toUpperCase();
        const matchesType =
          selectedReturnType === "RTO"
            ? t.includes("RTO") || r.returnId.toLowerCase().startsWith("cou_")
            : t.includes("RTV") || r.returnId.toLowerCase().startsWith("cus_");
        if (!matchesType) return false;
      }

      if (!q) return true;
      return (
        r.returnId.toLowerCase().includes(q) ||
        r.sellerOrderId.toLowerCase().includes(q) ||
        r.packetId.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.returnType.toLowerCase().includes(q) ||
        r.accountName.toLowerCase().includes(q)
      );
    });
  }, [returnsList, search, selectedReturnType]);

  const handleMockReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const accId = selectedAccountId === "ALL" ? accounts[0]?.id || null : selectedAccountId;
    try {
      setIsSubmittingMock(true);
      let nextReturnId = returnIdInput.trim();
      if (mockMode === "rto") {
        const cleanPacket = mockPacketOrReturnKey.trim().replace(/^cou_/i, "");
        if (!cleanPacket) {
          toast.error("Packet ID is required for Mock RTO.");
          return;
        }
        await myntraReturnService.triggerMockReturn({
          type: "rto",
          packetId: cleanPacket,
          marketplaceAccountId: accId,
        });
        nextReturnId = `cou_${cleanPacket}`;
        setReturnIdInput(nextReturnId);
        toast.success(`Triggered Mock RTO for packet ${cleanPacket}.`);
      } else if (mockMode === "rtv") {
        if (!mockOrderId.trim() || !mockOrderLineId.trim()) {
          toast.error("Seller Order ID and Order Line ID are required for Mock RTV.");
          return;
        }
        const rtvRes = await myntraReturnService.triggerMockReturn({
          type: "rtv",
          sellerOrderId: mockOrderId.trim(),
          orderLineId: mockOrderLineId.trim(),
          marketplaceAccountId: accId,
        });
        const rtvObj =
          rtvRes && typeof rtvRes === "object"
            ? (rtvRes as Record<string, unknown>)
            : null;
        const rtvData =
          rtvObj?.data && typeof rtvObj.data === "object"
            ? (rtvObj.data as Record<string, unknown>)
            : rtvObj;
        const generatedRtvId = String(
          rtvData?.returnId ||
            rtvData?.return_id ||
            rtvData?.id ||
            rtvData?.cusReturnId ||
            rtvData?.returnReferenceId ||
            ""
        ).trim();
        if (generatedRtvId) {
          nextReturnId = generatedRtvId;
          setReturnIdInput(generatedRtvId);
          toast.success(
            `Triggered Mock RTV for order ${mockOrderId.trim()} (Return ID: ${generatedRtvId}).`
          );
        } else {
          toast.success(`Triggered Mock RTV for order ${mockOrderId.trim()}.`);
        }
      } else {
        const key = mockPacketOrReturnKey.trim();
        if (!key) {
          toast.error("Return key (cou_... or cus_...) is required.");
          return;
        }
        const normalizedKey =
          mockMode === "rtoUpdate" && !key.startsWith("cou_")
            ? `cou_${key}`
            : mockMode === "rtvUpdate" && !key.startsWith("cus_")
              ? `cus_${key}`
              : key;
        await myntraReturnService.updateMockReturn(normalizedKey, {
          marketplaceAccountId: accId,
        });
        nextReturnId = normalizedKey;
        setReturnIdInput(nextReturnId);
        toast.success(`Updated mock return ${normalizedKey}.`);
      }
      setMockModalOpen(false);
      if (nextReturnId) {
        await fetchReturnsForSelection(nextReturnId);
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to trigger mock return."
      );
    } finally {
      setIsSubmittingMock(false);
    }
  };

  const handleDownloadCreditNote = async (record: MyntraReturnRecord) => {
    try {
      const data = await myntraReturnService.downloadCreditNote(
        { returnId: record.returnId },
        record.marketplaceAccountId
      );
      setCreditNoteTitle(`Credit Note Download (${record.returnId})`);
      setCreditNoteData(data);
      setCreditNoteModalOpen(true);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to download credit note."
      );
    }
  };

  const handleUploadCreditNote = async (record: MyntraReturnRecord) => {
    try {
      const data = await myntraReturnService.uploadCreditNote(
        { returnId: record.returnId },
        record.marketplaceAccountId
      );
      toast.success(`Uploaded credit note for ${record.returnId}.`);
      setCreditNoteTitle(`Credit Note Upload (${record.returnId})`);
      setCreditNoteData(data);
      setCreditNoteModalOpen(true);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to upload credit note."
      );
    }
  };

  const handleViewCreditNote = async (record: MyntraReturnRecord) => {
    setCreditNoteTitle(`Credit Note (${record.returnId})`);
    setCreditNoteData(null);
    setCreditNoteModalOpen(true);
    setIsLoadingCreditNote(true);
    try {
      const data = await myntraReturnService.getReturnCreditNoteDetails(
        record.returnId,
        record.marketplaceAccountId
      );
      setCreditNoteData(data);
    } catch (err: unknown) {
      setCreditNoteData({
        error:
          err instanceof Error
            ? err.message
            : "Failed to fetch credit note details.",
      });
    } finally {
      setIsLoadingCreditNote(false);
    }
  };

  return (
    <DashboardLayout title="Myntra Return">
      <div className="space-y-4 sm:space-y-6">
        {/* Header Card */}
        <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <RotateCcw className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Myntra Return
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Fetch and review Myntra return orders across your connected Myntra accounts.
                </p>
              </div>
            </div>

            {/* Header Account Dropdown + Return Type Dropdown + Refresh */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 self-stretch md:self-center">
              <ThemeSelectDropdown
                ariaLabel="Select Return Type"
                value={selectedReturnType}
                onChange={(val) =>
                  setSelectedReturnType(val as "ALL" | "RTV" | "RTO")
                }
                options={[
                  { value: "ALL", label: "All Returns (RTV / RTO)" },
                  { value: "RTV", label: "Customer Return (RTV)" },
                  { value: "RTO", label: "Courier Return (RTO)" },
                ]}
                icon={
                  <RotateCcw className="h-4 w-4 shrink-0 text-[#B88728] dark:text-[#E8C16D]" />
                }
                placeholder="Return Type"
                className="w-full sm:w-56 shrink-0"
                buttonClassName="w-full h-10 sm:h-11 rounded-2xl text-xs sm:text-sm"
                usePortal
              />

              <ThemeSelectDropdown
                ariaLabel="Select Myntra Account"
                value={selectedAccountId}
                onChange={setSelectedAccountId}
                options={accountOptions}
                icon={
                  <Store className="h-4 w-4 shrink-0 text-[#B88728] dark:text-[#E8C16D]" />
                }
                placeholder="Select Myntra Account"
                className="w-full sm:w-60 shrink-0"
                buttonClassName="w-full h-10 sm:h-11 rounded-2xl text-xs sm:text-sm"
                usePortal
              />

              <input
                type="text"
                value={returnIdInput}
                onChange={(e) => setReturnIdInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !isFetchingReturns && accounts.length > 0) {
                    fetchReturnsForSelection();
                  }
                }}
                placeholder="Return ID (e.g. cou_...)"
                aria-label="Myntra Return ID"
                className="h-10 sm:h-11 w-full sm:w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F5] dark:bg-white/[0.04] px-3.5 text-xs sm:text-sm font-medium text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D]"
              />

              <button
                type="button"
                disabled={isFetchingReturns || accounts.length === 0}
                onClick={() => fetchReturnsForSelection()}
                className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer disabled:opacity-50"
              >
                {isFetchingReturns ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span>Fetch Returns</span>
              </button>

              <button
                type="button"
                disabled={accounts.length === 0}
                onClick={() => setMockModalOpen(true)}
                className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F5] dark:bg-white/[0.04] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white transition-all hover:border-[#E8C16D] active:scale-[0.98] cursor-pointer disabled:opacity-50"
              >
                <Zap className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Mock Return</span>
              </button>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex items-center justify-between gap-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by Return ID, Order ID, Packet ID, SKU, Account..."
            ariaLabel="Search Myntra Returns"
            className="w-full md:max-w-md"
          />
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
            {filteredReturns.length} record(s)
          </span>
        </div>

        {/* Returns Table */}
        <div className="w-full overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm">
          <div className="w-full overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[850px] border-collapse text-left font-sans">
              <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">Return ID</th>
                  <th className="px-4 py-3 whitespace-nowrap">Order ID</th>
                  <th className="px-4 py-3 whitespace-nowrap">Packet ID</th>
                  <th className="px-4 py-3 whitespace-nowrap">SKU</th>
                  <th className="px-4 py-3 whitespace-nowrap">Type</th>
                  <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 whitespace-nowrap">Account</th>
                  <th className="px-4 py-3 whitespace-nowrap">Date</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Credit Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm">
                {isLoadingAccounts || isFetchingReturns ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-500 dark:text-slate-400">
                      <Loader2 className="h-5 w-5 animate-spin inline mr-2 text-[#B88728] dark:text-[#E8C16D]" />
                      Loading Myntra returns...
                    </td>
                  </tr>
                ) : accounts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-500 dark:text-slate-400 font-medium">
                      No Myntra accounts connected. Connect a Myntra account in Settings first.
                    </td>
                  </tr>
                ) : filteredReturns.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-500 dark:text-slate-400 font-medium">
                      No return records returned by Myntra API for the selected account.
                    </td>
                  </tr>
                ) : (
                  filteredReturns.map((rec) => (
                    <tr
                      key={rec.id}
                      className="hover:bg-[#FAF8F5] dark:hover:bg-white/[0.06] transition"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {rec.returnId}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {rec.sellerOrderId}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {rec.packetId}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {rec.sku}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex rounded-md bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/40 px-2 py-0.5 text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                          {rec.returnType}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {rec.status}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {rec.accountName}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {rec.date}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleViewCreditNote(rec)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 py-1 text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#251F14] transition cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadCreditNote(rec)}
                            title="Download Credit Note"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F5] dark:bg-white/[0.04] px-2 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:border-[#E8C16D] transition cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUploadCreditNote(rec)}
                            title="Upload Credit Note"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F5] dark:bg-white/[0.04] px-2 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:border-[#E8C16D] transition cursor-pointer"
                          >
                            <Upload className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal
        open={mockModalOpen}
        onClose={() => setMockModalOpen(false)}
        title="Trigger Mock Myntra Return"
      >
        <form onSubmit={handleMockReturnSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Mock Return Action
            </label>
            <select
              value={mockMode}
              onChange={(e) =>
                setMockMode(
                  e.target.value as "rto" | "rtv" | "rtoUpdate" | "rtvUpdate"
                )
              }
              className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white"
            >
              <option value="rto">Courier Return / RTO (cou_PacketId)</option>
              <option value="rtv">Customer Return / RTV</option>
              <option value="rtoUpdate">RTO Update Returns</option>
              <option value="rtvUpdate">RTV Update Returns</option>
            </select>
          </div>

          {mockMode === "rtv" ? (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Seller Order ID
                </label>
                <input
                  type="text"
                  value={mockOrderId}
                  onChange={(e) => setMockOrderId(e.target.value)}
                  placeholder="Enter Seller Order ID..."
                  className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Order Line ID
                </label>
                <input
                  type="text"
                  value={mockOrderLineId}
                  onChange={(e) => setMockOrderLineId(e.target.value)}
                  placeholder="Enter Order Line ID..."
                  className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {mockMode === "rto"
                  ? "Packet ID"
                  : mockMode === "rtoUpdate"
                    ? "Packet / Return Key (cou_...)"
                    : "Return Key (cus_...)"}
              </label>
              <input
                type="text"
                value={mockPacketOrReturnKey}
                onChange={(e) => setMockPacketOrReturnKey(e.target.value)}
                placeholder="Enter ID..."
                className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              fullWidth={false}
              onClick={() => setMockModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" fullWidth={false} disabled={isSubmittingMock}>
              {isSubmittingMock ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : (
                <Zap className="h-4 w-4 mr-1.5" />
              )}
              <span>Trigger Mock Return</span>
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={creditNoteModalOpen}
        onClose={() => setCreditNoteModalOpen(false)}
        title={creditNoteTitle}
      >
        <div className="space-y-4">
          {isLoadingCreditNote ? (
            <div className="flex items-center justify-center py-8 text-slate-500 dark:text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              <span>Fetching credit note details...</span>
            </div>
          ) : (
            <pre className="max-h-[60vh] overflow-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-[#080B11] p-3 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
              {JSON.stringify(creditNoteData ?? {}, null, 2)}
            </pre>
          )}
          <div className="flex justify-end">
            <Button
              variant="outline"
              fullWidth={false}
              onClick={() => setCreditNoteModalOpen(false)}
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
