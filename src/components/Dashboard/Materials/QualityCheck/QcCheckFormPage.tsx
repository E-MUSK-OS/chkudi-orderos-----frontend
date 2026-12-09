"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ClipboardList, Loader2, Plus, Save, Send, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import { getCurrentUserName } from "@/utils/auth";
import {
  QcPendingItem,
  QcSplitDetail,
  QcStaffUser,
  QualityCheckRecord,
} from "./types/qc.types";
import { qcService } from "./services/qc.service";

const PENDING_ROUTE = "/dashboard/inventory/material/quality-check/pending";
const COMPLETED_ROUTE = "/dashboard/inventory/material/quality-check/completed";

interface QcCheckFormPageProps {
  qcId?: string;
}

function getTodayStr() {
  return new Date().toISOString().split("T")[0];
}

export default function QcCheckFormPage({ qcId }: QcCheckFormPageProps) {
  const router = useRouter();
  const isEdit = Boolean(qcId);
  const todayStr = useMemo(() => getTodayStr(), []);

  const [loading, setLoading] = useState(Boolean(qcId));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [qcNo, setQcNo] = useState("");
  const [qcDate, setQcDate] = useState(todayStr);
  const [qcType, setQcType] = useState<"Reduce" | "Split" | "Reject">("Reduce");

  // Original Taka Info
  const [takaNo, setTakaNo] = useState("");
  const [barcode, setBarcode] = useState("");
  const [source, setSource] = useState("Purchase");
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [partyName, setPartyName] = useState("");
  const [refNo, setRefNo] = useState("");
  const [refDate, setRefDate] = useState<string | null>(null);
  const [color, setColor] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("Fabric");
  const [unit, setUnit] = useState("MTR");
  const [materialId, setMaterialId] = useState<string | null>(null);
  const [width, setWidth] = useState<number>(0);
  const [gsm, setGsm] = useState<number>(0);
  const [isIssued, setIsIssued] = useState(false);

  // Quantities & Rates
  const [originalQty, setOriginalQty] = useState<number>(0);
  const [originalRate, setOriginalRate] = useState<number>(0);
  const [passedQty, setPassedQty] = useState<number>(0);
  const [failedQty, setFailedQty] = useState<number>(0);
  const [shortQty, setShortQty] = useState<number>(0);
  const [rejectQty, setRejectQty] = useState<number>(0);
  const [finalRate, setFinalRate] = useState<number>(0);

  // Split Details
  const [splitDetails, setSplitDetails] = useState<QcSplitDetail[]>([]);

  // Footer
  const [preparedBy, setPreparedBy] = useState(getCurrentUserName());
  const [checkedBy, setCheckedBy] = useState("");
  const [remarks, setRemarks] = useState("");
  const [staffUsers, setStaffUsers] = useState<QcStaffUser[]>([]);

  useEffect(() => {
    let active = true;
    qcService
      .getMeta()
      .then((m) => {
        if (active) setStaffUsers(m.staffUsers || []);
      })
      .catch(() => {});

    if (qcId) {
      setLoading(true);
      qcService
        .getQcById(qcId)
        .then((rec: QualityCheckRecord) => {
          if (!active) return;
          setQcNo(rec.qcNo);
          setQcDate(
            rec.qcDate ? String(rec.qcDate).split("T")[0] : todayStr
          );
          setQcType(
            (rec.qcType as "Reduce" | "Split" | "Reject") || "Reduce"
          );
          setTakaNo(rec.takaNo || "");
          setBarcode(rec.barcode || "");
          setSource(rec.source || "Purchase");
          setSourceId(rec.sourceId || null);
          setPartyName(rec.partyName || "");
          setRefNo(rec.refNo || "");
          setRefDate(rec.refDate || null);
          setColor(rec.color || "");
          setSku(rec.sku || "");
          setCategory(rec.category || "Fabric");
          setUnit(rec.unit || "MTR");
          setMaterialId(rec.materialId || null);
          setWidth(Number(rec.width) || 0);
          setGsm(Number(rec.gsm) || 0);
          setIsIssued(Boolean(rec.isIssued));
          setOriginalQty(Number(rec.originalQty) || 0);
          setOriginalRate(Number(rec.originalRate) || 0);
          setPassedQty(Number(rec.passedQty) || 0);
          setFailedQty(Number(rec.failedQty) || 0);
          setShortQty(Number(rec.shortQty) || 0);
          setRejectQty(Number(rec.rejectQty) || 0);
          setFinalRate(Number(rec.finalRate) || 0);
          setSplitDetails(
            Array.isArray(rec.splitDetails) ? rec.splitDetails : []
          );
          setPreparedBy(rec.preparedBy || getCurrentUserName());
          setCheckedBy(rec.checkedBy || "");
          setRemarks(rec.remarks || "");
        })
        .catch((err: any) => {
          toast.error(err?.message || "Failed to load Quality Check");
          router.push(COMPLETED_ROUTE);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      qcService
        .getNextQcNo()
        .then((n) => {
          if (active) setQcNo(n);
        })
        .catch(() => {});

      if (typeof window !== "undefined") {
        const raw = sessionStorage.getItem("qc_pending_item");
        if (raw) {
          try {
            const p: QcPendingItem = JSON.parse(raw);
            setTakaNo(p.takaNo || "");
            setBarcode(p.barcode || "");
            setSource(p.source || "Purchase");
            setSourceId(p.sourceId || null);
            setPartyName(p.partyName || "");
            setRefNo(p.refNo || "");
            setRefDate(p.refDate || null);
            setColor(p.color || "");
            setSku(p.sku || "");
            setCategory(p.category || "Fabric");
            setUnit(p.unit || "MTR");
            setMaterialId(p.materialId || null);
            setWidth(Number(p.width) || 0);
            setGsm(Number(p.gsm) || 0);
            setIsIssued(Boolean(p.isIssued));
            setOriginalQty(Number(p.qty) || 0);
            setOriginalRate(Number(p.rate) || 0);
            setFinalRate(Number(p.rate) || 0);
            setRejectQty(Number(p.qty) || 0);
            setFailedQty(Number(p.qty) || 0);
          } catch {
            // ignore
          }
        }
      }
    }

    return () => {
      active = false;
    };
  }, [qcId, router, todayStr]);

  const staffOptions: ThemeSelectOption[] = useMemo(() => {
    const opts = staffUsers.map((u) => ({
      value: u.fullName || u.username,
      label: u.fullName || u.username,
    }));
    if (checkedBy && !opts.some((o) => o.value === checkedBy)) {
      opts.push({ value: checkedBy, label: checkedBy });
    }
    return opts;
  }, [staffUsers, checkedBy]);

  const reduceTotalQty = useMemo(
    () => Number(passedQty || 0) + Number(failedQty || 0) + Number(shortQty || 0),
    [passedQty, failedQty, shortQty]
  );

  const splitPassedTotal = useMemo(
    () => splitDetails.reduce((s, r) => s + (Number(r.passedQty) || 0), 0),
    [splitDetails]
  );

  const handleAddSplitRow = () => {
    setSplitDetails((prev) => [
      ...prev,
      {
        takaNo: `${takaNo || "T"}-${prev.length + 1}`,
        passedQty: 0,
        width,
        gsm,
        finalRate: originalRate,
      },
    ]);
  };

  const isReadOnly = isEdit && isIssued;

  const handleDelete = async () => {
    if (!isEdit || !qcId || isReadOnly) return;
    try {
      setDeleting(true);
      await qcService.deleteQc(qcId);
      toast.success(`Deleted ${qcNo}`);
      router.push(COMPLETED_ROUTE);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Quality Check");
    } finally {
      setDeleting(false);
    }
  };

  const handleSave = async () => {
    if (isReadOnly) return;
    if (!takaNo.trim() || !sku.trim()) {
      toast.error("Taka No and Material SKU are required.");
      return;
    }

    const payload = {
      qcNo: qcNo.trim(),
      qcDate,
      source,
      sourceId,
      takaNo,
      barcode,
      materialId,
      sku,
      color,
      category,
      unit,
      partyName,
      refNo,
      refDate,
      qcType,
      originalQty,
      originalRate,
      passedQty:
        qcType === "Split"
          ? splitPassedTotal
          : qcType === "Reject"
            ? 0
            : passedQty,
      failedQty: qcType === "Reject" ? originalQty : failedQty,
      shortQty,
      rejectQty: qcType === "Reject" ? rejectQty : 0,
      finalRate,
      width,
      gsm,
      splitDetails: qcType === "Split" ? splitDetails : [],
      preparedBy,
      checkedBy: checkedBy || null,
      remarks: remarks || null,
      isIssued,
    };

    try {
      setSaving(true);
      if (isEdit && qcId) {
        await qcService.updateQc(qcId, payload);
        toast.success(`Updated ${qcNo}`);
        router.push(COMPLETED_ROUTE);
      } else {
        await qcService.createQc(payload);
        toast.success(`Saved ${qcNo}`);
        router.push(PENDING_ROUTE);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Quality Check");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full h-10 px-3.5 text-xs font-semibold rounded-xl sm:rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 focus:border-[#E8C16D]";
  const readOnlyCls =
    "w-full h-10 px-3.5 text-xs font-semibold rounded-xl sm:rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0] dark:bg-[#131B2E] text-[#0A0E1A] dark:text-slate-200 cursor-not-allowed";

  return (
    <DashboardLayout title="Quality Check">
      {loading ? (
        <div className="flex items-center justify-center min-h-[360px]">
          <div className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
            Loading Quality Check...
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden">
          {/* 1. Header Card */}
          <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => router.push(isEdit ? COMPLETED_ROUTE : PENDING_ROUTE)}
                  className="inline-flex h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 items-center justify-center rounded-2xl border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] cursor-pointer"
                  title="Back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D] space-y-1.5">
                  <ShieldCheck className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
                </div>
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Quality Check
                </h1>
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2.5 w-full sm:w-auto">
                <div className="w-full sm:w-auto h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-xs sm:text-sm flex items-center justify-center">
                  {qcNo || "QC/2026-2027/1"}
                </div>
                <div className="w-full sm:w-36">
                  <DatePicker
                    allowInput
                    value={qcDate}
                    onChange={(_, str) => setQcDate(str || todayStr)}
                    placeholder="YYYY-MM-DD"
                    dateFormat="yyyy-MM-dd"
                    className="w-full"
                    buttonClassName="h-10 sm:h-11 px-2.5 rounded-2xl text-xs sm:text-sm font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 2. Main Body Card */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 shadow-sm space-y-5">
            {/* Original Taka Information */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                  Original Taka Information:
                </h2>
                {isIssued && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <Send className="w-3.5 h-3.5" />
                    Issued
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Taka No.
                  </label>
                  <input aria-label="Taka No." type="text" value={takaNo} readOnly disabled className={readOnlyCls} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Source.
                  </label>
                  <input aria-label="Source." type="text" value={source} readOnly disabled className={readOnlyCls} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Party Name.
                  </label>
                  <input aria-label="Party Name." type="text" value={partyName || "-"} readOnly disabled className={readOnlyCls} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Ref. No.
                  </label>
                  <input aria-label="Ref. No." type="text" value={refNo || "-"} readOnly disabled className={readOnlyCls} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Color.
                  </label>
                  <input aria-label="Color." type="text" value={color || "-"} readOnly disabled className={readOnlyCls} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    SKU.
                  </label>
                  <input aria-label="SKU." type="text" value={sku} readOnly disabled className={readOnlyCls} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Width.
                  </label>
                  <input aria-label="Width."
                    type="number"
                    value={width || 0}
                    readOnly={isReadOnly}
                    disabled={isReadOnly}
                    onChange={(e) => setWidth(parseFloat(e.target.value) || 0)}
                    className={`${isReadOnly ? readOnlyCls : inputCls} text-left font-mono`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    GSM.
                  </label>
                  <input aria-label="GSM."
                    type="number"
                    value={gsm || 0}
                    readOnly={isReadOnly}
                    disabled={isReadOnly}
                    onChange={(e) => setGsm(parseFloat(e.target.value) || 0)}
                    className={`${isReadOnly ? readOnlyCls : inputCls} text-left font-mono`}
                  />
                </div>
              </div>
            </div>

            {/* 3-Way Segmented Mode Selector: Reduce | Split | Reject */}
            <div className="grid grid-cols-3 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11] p-1 gap-1">
              {(["Reduce", "Split", "Reject"] as const).map((mode) => {
                const active = qcType === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => setQcType(mode)}
                    className={`h-10 sm:h-11 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                      isReadOnly ? "cursor-not-allowed opacity-70" : "cursor-pointer"
                    } ${
                      active
                        ? "bg-white dark:bg-[#131B2E] text-[#0A0E1A] dark:text-[#E8C16D] border border-[#E8C16D]/60 shadow-xs"
                        : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                    }`}
                  >
                    <span
                      className={`h-3 w-3 rounded-full border-2 flex items-center justify-center ${
                        active
                          ? "border-[#B88728] dark:border-[#E8C16D]"
                          : "border-slate-400"
                      }`}
                    >
                      {active && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#B88728] dark:bg-[#E8C16D]" />
                      )}
                    </span>
                    {mode}
                  </button>
                );
              })}
            </div>

            {/* Mode 1: Reduce */}
            {qcType === "Reduce" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      Original Qty.
                    </label>
                    <input aria-label="Original Qty."
                      type="text"
                      value={originalQty}
                      readOnly
                      disabled
                      className={`${readOnlyCls} text-left font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      Original Rate
                    </label>
                    <input aria-label="Original Rate"
                      type="text"
                      value={originalRate}
                      readOnly
                      disabled
                      className={`${readOnlyCls} text-left font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      QC Passed Qty
                    </label>
                    <input aria-label="QC Passed Qty"
                      type="number"
                      min={0}
                      step="any"
                      readOnly={isReadOnly}
                      disabled={isReadOnly}
                      value={passedQty || 0}
                      onChange={(e) => setPassedQty(parseFloat(e.target.value) || 0)}
                      className={`${isReadOnly ? readOnlyCls : inputCls} text-left font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      QC Failed Qty
                    </label>
                    <input aria-label="QC Failed Qty"
                      type="number"
                      min={0}
                      step="any"
                      readOnly={isReadOnly}
                      disabled={isReadOnly}
                      value={failedQty || 0}
                      onChange={(e) => setFailedQty(parseFloat(e.target.value) || 0)}
                      className={`${isReadOnly ? readOnlyCls : inputCls} text-left font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      QC Short Qty
                    </label>
                    <input aria-label="QC Short Qty"
                      type="number"
                      min={0}
                      step="any"
                      readOnly={isReadOnly}
                      disabled={isReadOnly}
                      value={shortQty || 0}
                      onChange={(e) => setShortQty(parseFloat(e.target.value) || 0)}
                      className={`${isReadOnly ? readOnlyCls : inputCls} text-left font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      Final Rate
                    </label>
                    <input aria-label="Final Rate"
                      type="number"
                      min={0}
                      step="any"
                      readOnly={isReadOnly}
                      disabled={isReadOnly}
                      value={finalRate || 0}
                      onChange={(e) => setFinalRate(parseFloat(e.target.value) || 0)}
                      className={`${isReadOnly ? readOnlyCls : inputCls} text-left font-mono`}
                    />
                  </div>
                </div>
                <div className="text-left text-xs font-bold text-[#0A0E1A] dark:text-white">
                  Total Qty:{" "}
                  <span className="font-mono text-[#B88728] dark:text-[#E8C16D]">
                    {reduceTotalQty.toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {/* Mode 2: Split */}
            {qcType === "Split" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      Original Qty.
                    </label>
                    <input aria-label="Original Qty."
                      type="text"
                      value={originalQty}
                      readOnly
                      disabled
                      className={`${readOnlyCls} text-left font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      Original Rate
                    </label>
                    <input aria-label="Original Rate"
                      type="text"
                      value={originalRate}
                      readOnly
                      disabled
                      className={`${readOnlyCls} text-left font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      Total QC Failed Qty.
                    </label>
                    <input aria-label="Total QC Failed Qty."
                      type="number"
                      min={0}
                      step="any"
                      value={failedQty || 0}
                      onChange={(e) => setFailedQty(parseFloat(e.target.value) || 0)}
                      className={`${inputCls} text-left font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      Total QC Short Qty.
                    </label>
                    <input aria-label="Total QC Short Qty."
                      type="number"
                      min={0}
                      step="any"
                      value={shortQty || 0}
                      onChange={(e) => setShortQty(parseFloat(e.target.value) || 0)}
                      className={`${inputCls} text-left font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                      Total Final Rate.
                    </label>
                    <input aria-label="Total Final Rate."
                      type="number"
                      min={0}
                      step="any"
                      value={finalRate || 0}
                      onChange={(e) => setFinalRate(parseFloat(e.target.value) || 0)}
                      className={`${inputCls} text-left font-mono`}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                      Split Detail.
                    </h3>
                    <button
                      type="button"
                      onClick={handleAddSplitRow}
                      className="inline-flex h-10 sm:h-11 items-center gap-1.5 px-3.5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Row
                    </button>
                  </div>

                  <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse text-xs font-sans">
                      <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] text-xs sm:text-sm">
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-10">No.</th>
 <th className="py-2.5 sm:py-3 px-2.5 min-w-[110px] text-left">Taka No.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left min-w-[110px]">QC Passed Qty.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left min-w-[85px]">Width.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left min-w-[85px]">GSM.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left min-w-[100px]">Final Rate.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-14">Action.</th>
 </tr>
 </thead>
                      <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                        {splitDetails.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-slate-400">
                              <div className="flex flex-col items-center gap-1.5">
                                <ClipboardList className="w-7 h-7 text-[#E8C16D]/60" />
                                <span>No data available</span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          splitDetails.map((row, idx) => (
                            <tr key={idx}>
                              <td className="py-1.5 px-2.5 text-left font-mono text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="py-1.5 px-2.5 text-left">
                                <input aria-label="Input field"
                                  type="text"
                                  value={row.takaNo}
                                  onChange={(e) =>
                                    setSplitDetails((prev) =>
                                      prev.map((r, i) =>
                                        i === idx ? { ...r, takaNo: e.target.value } : r
                                      )
                                    )
                                  }
                                  className="w-full h-8 px-2 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] font-mono text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-2.5 text-left">
                                <input aria-label="Enter number"
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={row.passedQty || 0}
                                  onChange={(e) =>
                                    setSplitDetails((prev) =>
                                      prev.map((r, i) =>
                                        i === idx
                                          ? { ...r, passedQty: parseFloat(e.target.value) || 0 }
                                          : r
                                      )
                                    )
                                  }
                                  className="w-full h-8 px-2 text-left rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] font-mono text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-2.5 text-left">
                                <input aria-label="Enter number"
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={row.width || 0}
                                  onChange={(e) =>
                                    setSplitDetails((prev) =>
                                      prev.map((r, i) =>
                                        i === idx
                                          ? { ...r, width: parseFloat(e.target.value) || 0 }
                                          : r
                                      )
                                    )
                                  }
                                  className="w-full h-8 px-2 text-left rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] font-mono text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-2.5 text-left">
                                <input aria-label="Enter number"
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={row.gsm || 0}
                                  onChange={(e) =>
                                    setSplitDetails((prev) =>
                                      prev.map((r, i) =>
                                        i === idx
                                          ? { ...r, gsm: parseFloat(e.target.value) || 0 }
                                          : r
                                      )
                                    )
                                  }
                                  className="w-full h-8 px-2 text-left rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] font-mono text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-2.5 text-left">
                                <input aria-label="Enter number"
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={row.finalRate || 0}
                                  onChange={(e) =>
                                    setSplitDetails((prev) =>
                                      prev.map((r, i) =>
                                        i === idx
                                          ? { ...r, finalRate: parseFloat(e.target.value) || 0 }
                                          : r
                                      )
                                    )
                                  }
                                  className="w-full h-8 px-2 text-left rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] font-mono text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-2.5 text-left">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSplitDetails((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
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
              </div>
            )}

            {/* Mode 3: Reject */}
            {qcType === "Reject" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Original Qty.
                  </label>
                  <input aria-label="Original Qty."
                    type="text"
                    value={originalQty}
                    readOnly
                    disabled
                    className={`${readOnlyCls} text-left font-mono`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Original Rate
                  </label>
                  <input aria-label="Original Rate"
                    type="text"
                    value={originalRate}
                    readOnly
                    disabled
                    className={`${readOnlyCls} text-left font-mono`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    QC Reject Qty
                  </label>
                  <input aria-label="QC Reject Qty"
                    type="number"
                    min={0}
                    step="any"
                    value={rejectQty || 0}
                    onChange={(e) => setRejectQty(parseFloat(e.target.value) || 0)}
                    className={`${inputCls} text-left font-mono`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    QC Short Qty
                  </label>
                  <input aria-label="QC Short Qty"
                    type="number"
                    min={0}
                    step="any"
                    value={shortQty || 0}
                    onChange={(e) => setShortQty(parseFloat(e.target.value) || 0)}
                    className={`${inputCls} text-left font-mono`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Final Rate
                  </label>
                  <input aria-label="Final Rate"
                    type="number"
                    min={0}
                    step="any"
                    value={finalRate || 0}
                    onChange={(e) => setFinalRate(parseFloat(e.target.value) || 0)}
                    className={`${inputCls} text-left font-mono`}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. Footer Bar */}
          <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm">
            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
              <div className="grid grid-cols-1 md:grid-cols-3 xl:flex xl:flex-wrap xl:items-center gap-3 flex-1">
                <div className="flex items-center gap-2.5 w-full md:flex-col md:items-start xl:flex-row xl:items-center xl:w-auto">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200 whitespace-nowrap">
                    Prepared By
                  </label>
                  <input aria-label="Prepared By"
                    type="text"
                    value={preparedBy}
                    disabled
                    readOnly
                    className="h-10 sm:h-11 w-full xl:w-44 px-3.5 text-xs font-bold rounded-2xl bg-[#F7F5F0] dark:bg-[#131B2E] border border-[#E7E0D2] dark:border-white/[0.12] text-[#0A0E1A] dark:text-slate-100 cursor-not-allowed"
                  />
                </div>

                <div className="flex items-center gap-2.5 w-full md:flex-col md:items-start xl:flex-row xl:items-center xl:w-auto">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200 whitespace-nowrap">
                    Checked By
                  </label>
                  <div className="w-full xl:w-44">
                    <ThemeSelectDropdown
                      value={checkedBy}
                      onChange={setCheckedBy}
                      options={staffOptions}
                      placeholder="Select ..."
                      disabled={isReadOnly}
                      className="w-full"
                      buttonClassName="w-full h-10 sm:h-11 text-xs rounded-2xl"
                      menuClassName="w-full min-w-[220px]"
                      usePortal
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2.5 w-full md:flex-col md:items-start xl:flex-row xl:items-center xl:flex-1 xl:max-w-sm">
                  <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200 whitespace-nowrap">
                    Remarks
                  </label>
                  <input aria-label="Remarks"
                    type="text"
                    value={remarks}
                    readOnly={isReadOnly}
                    disabled={isReadOnly}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Write remarks"
                    className="h-10 sm:h-11 w-full px-3.5 text-xs font-medium rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D] disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto md:self-end xl:self-auto">
                {isEdit && (
                  <button
                    type="button"
                    disabled={deleting || isReadOnly}
                    onClick={handleDelete}
                    className="inline-flex flex-1 md:flex-none justify-center h-11 items-center gap-2 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white px-5 text-sm font-bold shadow-sm disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-4 h-4" />
                    {deleting ? "Deleting..." : "Delete"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving || isReadOnly}
                  onClick={handleSave}
                  className="inline-flex flex-1 md:flex-none justify-center h-11 items-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] px-6 text-sm font-bold text-[#0A0E1A] shadow-sm disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Save className="w-4 h-4" />
                  {saving ? "Saving..." : isEdit ? "Update" : "Save"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
