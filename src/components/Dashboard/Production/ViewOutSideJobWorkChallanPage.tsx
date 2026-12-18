"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Printer, Share2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import {
  outSideJobWorkChallanService,
  type OutSideJobWorkChallanRecord,
} from "./services/outSideJobWorkChallan.service";

function fmtNum(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ViewOutSideJobWorkChallanPage({
  challanId,
}: {
  challanId: string;
}) {
  const router = useRouter();
  const [record, setRecord] = useState<OutSideJobWorkChallanRecord | null>(
    null
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await outSideJobWorkChallanService.getById(challanId);
        if (active) setRecord(data);
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Job Work Challan"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [challanId]);

  const handlePrint = () => {
    if (!record) return;
    const esc = (s: unknown) =>
      String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    const rowsHtml = (record.items || [])
      .map(
        (it, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${esc(it.orderNo || "-")}</td>
          <td>${esc(it.lotNo || "-")}</td>
          <td>${esc(it.productSku || "-")}</td>
          <td>${esc(it.size || "-")}</td>
          <td>${esc(it.hsnCode || "-")}</td>
          <td style="text-align:right">${fmtNum(it.qty)}</td>
          <td style="text-align:right">${fmtNum(it.rate)}</td>
          <td style="text-align:right">${fmtNum(it.amount)}</td>
        </tr>`
      )
      .join("");

    const html = `
      <div style="font-family: Arial, sans-serif; color: #111827; padding: 14mm;">
        <style>
          @page { size: A4 portrait; margin: 0; }
          body { margin: 0; }
          h1 { text-align: center; font-size: 16px; margin: 0 0 12px 0; }
          .meta { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 12px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; }
          th { background: #f3f4f6; font-weight: 700; }
        </style>
        <h1>CHALLAN [ JOB WORK ]</h1>
        <div class="meta">
          <div>
            <div><strong>Party:</strong> ${esc(record.partyName)}</div>
            <div><strong>Mobile:</strong> ${esc(record.partyMobile || "-")}</div>
            <div><strong>GSTIN:</strong> ${esc(record.partyGst || "-")}</div>
          </div>
          <div>
            <div><strong>Challan No:</strong> ${esc(record.challanNo)}</div>
            <div><strong>Date:</strong> ${esc(record.challanDate)}</div>
            <div><strong>Party Challan No:</strong> ${esc(record.partyChallanNo || "-")}</div>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Order No.</th>
              <th>Lot No.</th>
              <th>Product SKU</th>
              <th>Size</th>
              <th>HSN</th>
              <th style="text-align:right">Qty</th>
              <th style="text-align:right">Rate</th>
              <th style="text-align:right">Amount</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr>
              <th colspan="6" style="text-align:right">Total Qty</th>
              <th style="text-align:right">${fmtNum(record.totalQty)}</th>
              <th colspan="2"></th>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
    printHtmlInIframe(html, record.challanNo || "Job-Work-Challan");
  };

  return (
    <DashboardLayout title="View Challan [ Job Work ]">
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              router.push("/dashboard/production/out-side/job-work/challan")
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-semibold text-[#111827] dark:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4D37C] text-[#111827] text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-semibold text-[#111827] dark:text-white cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== "undefined" && navigator.clipboard) {
                  void navigator.clipboard.writeText(window.location.href);
                  toast.success("Link copied to clipboard");
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-semibold text-[#111827] dark:text-white cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/out-side/job-work/challan")
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/30 text-rose-500 text-xs font-semibold cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        <div className="max-w-4xl mx-auto bg-white text-[#111827] rounded-2xl shadow-lg p-8">
          {loading ? (
            <div className="py-16 text-center text-xs text-gray-500">
              Loading challan...
            </div>
          ) : !record ? (
            <div className="py-16 text-center text-xs text-gray-500">
              Challan not found.
            </div>
          ) : (
            <div className="space-y-6">
              <h1 className="text-center text-lg font-bold tracking-wide border-b pb-3">
                CHALLAN [ JOB WORK ]
              </h1>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="space-y-1">
                  <div>
                    <span className="font-semibold">Party Name:</span>{" "}
                    {record.partyName}
                  </div>
                  <div>
                    <span className="font-semibold">Mobile:</span>{" "}
                    {record.partyMobile || "-"}
                  </div>
                  <div>
                    <span className="font-semibold">Address:</span>{" "}
                    {record.partyAddress || "-"}
                  </div>
                  <div>
                    <span className="font-semibold">GSTIN:</span>{" "}
                    {record.partyGst || "-"}
                  </div>
                </div>
                <div className="space-y-1 text-right">
                  <div>
                    <span className="font-semibold">Challan No:</span>{" "}
                    {record.challanNo}
                  </div>
                  <div>
                    <span className="font-semibold">Date:</span>{" "}
                    {record.challanDate}
                  </div>
                  <div>
                    <span className="font-semibold">Party Challan No:</span>{" "}
                    {record.partyChallanNo || "-"}
                  </div>
                  <div>
                    <span className="font-semibold">Prepared By:</span>{" "}
                    {record.preparedBy || "-"}
                  </div>
                </div>
              </div>

              <table className="w-full text-xs border-collapse border border-gray-300">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 px-2.5 py-2 text-left">
                      No.
                    </th>
                    <th className="border border-gray-300 px-2.5 py-2 text-left">
                      Order No.
                    </th>
                    <th className="border border-gray-300 px-2.5 py-2 text-left">
                      Lot No.
                    </th>
                    <th className="border border-gray-300 px-2.5 py-2 text-left">
                      Product SKU
                    </th>
                    <th className="border border-gray-300 px-2.5 py-2 text-left">
                      Size
                    </th>
                    <th className="border border-gray-300 px-2.5 py-2 text-left">
                      HSN
                    </th>
                    <th className="border border-gray-300 px-2.5 py-2 text-right">
                      Qty
                    </th>
                    <th className="border border-gray-300 px-2.5 py-2 text-right">
                      Rate
                    </th>
                    <th className="border border-gray-300 px-2.5 py-2 text-right">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(record.items || []).map((it, idx) => (
                    <tr key={`p-${idx}`}>
                      <td className="border border-gray-300 px-2.5 py-1.5">
                        {idx + 1}
                      </td>
                      <td className="border border-gray-300 px-2.5 py-1.5">
                        {it.orderNo || "-"}
                      </td>
                      <td className="border border-gray-300 px-2.5 py-1.5">
                        {it.lotNo || "-"}
                      </td>
                      <td className="border border-gray-300 px-2.5 py-1.5">
                        {it.productSku || "-"}
                      </td>
                      <td className="border border-gray-300 px-2.5 py-1.5">
                        {it.size || "-"}
                      </td>
                      <td className="border border-gray-300 px-2.5 py-1.5">
                        {it.hsnCode || "-"}
                      </td>
                      <td className="border border-gray-300 px-2.5 py-1.5 text-right">
                        {fmtNum(it.qty)}
                      </td>
                      <td className="border border-gray-300 px-2.5 py-1.5 text-right">
                        {fmtNum(it.rate)}
                      </td>
                      <td className="border border-gray-300 px-2.5 py-1.5 text-right">
                        {fmtNum(it.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-gray-50 font-bold">
                    <td
                      colSpan={6}
                      className="border border-gray-300 px-2.5 py-2 text-right"
                    >
                      Total Qty
                    </td>
                    <td className="border border-gray-300 px-2.5 py-2 text-right">
                      {fmtNum(record.totalQty)}
                    </td>
                    <td
                      colSpan={2}
                      className="border border-gray-300 px-2.5 py-2"
                    ></td>
                  </tr>
                </tfoot>
              </table>

              {record.remarks && (
                <div className="text-xs">
                  <span className="font-semibold">Remarks:</span>{" "}
                  {record.remarks}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
