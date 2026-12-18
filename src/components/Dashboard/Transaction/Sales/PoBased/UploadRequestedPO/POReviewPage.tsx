"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, AlertCircle, ClipboardList, Store, CalendarDays, MapPin } from "lucide-react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import api from "@/services/axios";
import { getCurrentUser, isRouteAllowed } from "@/utils/pagePermissions";
import { requestedPoService } from "./services/requestedPo.service";
import type { RequestedPO } from "./types/requestedPo.types";
import VendorDecision, { type Result } from "./components/VendorDecision";

const root = "/transaction/sales/po-based/upload-requested-po";
const card = "rounded-2xl border border-[#E7E0D2] bg-white shadow-sm dark:border-white/10 dark:bg-[#0F1626]";

export default function POReviewPage({ id, storeId }: { id: string; storeId?: string }) {
  const [snapshot, setSnapshot] = useState<{ po: RequestedPO; result: Result }>();
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const po = snapshot?.po;
  const store = po?.storeId || storeId;
  const back = store ? root + "?storeId=" + encodeURIComponent(store) : root;
  const destination = po?.items[0]?.rawData?.["Ship to"];

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        if (!isRouteAllowed("/dashboard" + root, getCurrentUser())) {
          setError("You do not have permission to review purchase orders.");
          return;
        }
        const { data } = await api.post<Result>("/amazon/connect/po/status", { poId: id });
        if (ignore) return;
        const order = await requestedPoService.getById(id);
        if (ignore) return;
        if (!order?.vendorAccountId || order.id !== id) {
          setError("This Amazon purchase order is no longer available.");
          return;
        }
        setSnapshot({ po: order, result: data });
      } catch (e) {
        if (!ignore)
          setError(
            (e as { response?: { data?: { message?: string } } }).response?.data?.message ||
              "Could not verify the current Amazon status. Check the Vendor connection and retry.",
          );
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    const task = setTimeout(load, 0);
    return () => { ignore = true; clearTimeout(task); };
  }, [id, version]);

  function refresh() {
    setError("");
    setLoading(true);
    setVersion((v) => v + 1);
  }

  return (
    <DashboardLayout title="Review purchase order">
      <div className="mx-auto w-full max-w-[1680px] space-y-4 pb-8 text-sm text-[#0A0E1A] dark:text-slate-100">
        <div className="flex items-center justify-between gap-3">
          <Link
            href={back}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-amber-700 dark:text-slate-300 dark:hover:text-amber-300"
          >
            <ArrowLeft size={16} /> Back to PO history
          </Link>
          <button
            type="button"
            onClick={refresh}
            disabled={loading || sending}
            className={
              card +
              " inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold hover:border-amber-400 disabled:opacity-60"
            }
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh status
          </button>
        </div>
        {po && (
          <header className={card + " flex flex-wrap items-center justify-between gap-5 p-5"}>
            <div className="flex items-start gap-4">
              <div className="hidden rounded-2xl border border-amber-400/30 bg-amber-50 p-3 text-amber-700 sm:block dark:bg-amber-400/10 dark:text-amber-300">
                <ClipboardList size={24} />
              </div>
              <div>
                <p className="mb-1 text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-300">
                  Amazon Vendor Central
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="break-all text-2xl font-bold tracking-tight">PO #{po.poNumber}</h1>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
                    {po.amazonState}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Store size={14} />
                    {po.storeName} · {po.vendorCode}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays size={14} />
                    {po.poDate}
                  </span>
                  {!!destination && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={14} />
                      Ship to {String(destination)}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Order value</p>
              <p className="text-xl font-bold tabular-nums">
                {po.totalAmount.toLocaleString("en-IN", { style: "currency", currency: "INR" })}
              </p>
            </div>
          </header>
        )}
        {loading && (
          <div role="status" className={card + " p-8 text-center"}>
            Checking purchase order with Amazon…
          </div>
        )}
        {error && (
          <div role="alert" className={card + " flex items-center gap-3 p-5"}>
            <AlertCircle className="shrink-0 text-rose-500" />
            {error}
            <button className="ml-auto font-semibold underline" onClick={refresh}>
              Retry
            </button>
          </div>
        )}
        {snapshot && (
          <div hidden={loading || !!error}>
            <VendorDecision
              key={snapshot.po.amazonRevision}
              po={snapshot.po}
              status={snapshot.result}
              onSending={setSending}
            />
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
