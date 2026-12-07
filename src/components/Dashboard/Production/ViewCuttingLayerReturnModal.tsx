"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Printer } from "lucide-react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import {
  CuttingLayerReturnRecord,
  cuttingLayerReturnService,
} from "./services/cuttingLayerReturn.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

export default function ViewCuttingLayerReturnModal({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<CuttingLayerReturnRecord | null>(null);

  useEffect(() => {
    cuttingLayerReturnService
      .getAll()
      .then((res) => {
        const found = (res.records || []).find((r) => r.id === id) || null;
        setRecord(found);
      })
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <DashboardLayout title="View Layer & Return">
      <div className="space-y-4 font-sans max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-2 print:hidden">
          <button
            type="button"
            onClick={() =>
              router.push("/dashboard/production/in-house/cutting/layer-return")
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#0A0E1A] dark:text-[#E8C16D] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to List</span>
          </button>

          <div className="flex items-center gap-2">
            {record && (
              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/dashboard/production/in-house/cutting/layer-return/create?id=${record.id}`
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-xs font-bold text-[#0A0E1A] dark:text-white cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E8C16D] text-xs font-bold text-[#0A0E1A] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Loading record...
          </div>
        ) : !record ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Record not found.
          </div>
        ) : (
          <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-6 space-y-5 shadow-sm text-xs">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7E0D2]/60 dark:border-white/[0.08] pb-4">
              <div>
                <h2 className="text-lg font-black text-[#0A0E1A] dark:text-white">
                  Layer &amp; Material Return [ Cutting ]
                </h2>
                <p className="text-slate-500 mt-0.5">
                  CPLR No:{" "}
                  <span className="font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                    {record.cplrNo}
                  </span>
                </p>
              </div>
              <div className="text-right space-y-0.5">
                <div>Date: {fmtDate(record.entryDate)}</div>
                <div>Worksite: {record.worksiteType}</div>
                <div>Party: {record.partyName || "-"}</div>
                <div>Prepared By: {record.preparedBy || "-"}</div>
                {record.checkedBy && <div>Checked By: {record.checkedBy}</div>}
              </div>
            </div>

            <div>
              <h3 className="font-bold text-[#0A0E1A] dark:text-white mb-2">
                Layer Details
              </h3>
              <table className="w-full border-collapse border border-[#E7E0D2] dark:border-white/[0.08]">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D]">
                    <th className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-left">
                      Batch
                    </th>
                    <th className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-left">
                      Lot &amp; SKU
                    </th>
                    <th className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-left">
                      Size
                    </th>
                    <th className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right">
                      Layers
                    </th>
                    <th className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right">
                      Pcs
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(record.layerDetails || []).map((r, i) => (
                    <tr key={i}>
                      <td className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] font-mono">
                        {r.batchNo || "-"}
                      </td>
                      <td className="p-2 border border-[#E7E0D2] dark:border-white/[0.08]">
                        {r.materialName || `${r.lotNo || "-"} • ${r.productSku || "-"}`}
                      </td>
                      <td className="p-2 border border-[#E7E0D2] dark:border-white/[0.08]">
                        {r.size || r.unit || "-"}
                      </td>
                      <td className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right font-mono">
                        {r.layerCount ?? r.layers ?? 0}
                      </td>
                      <td className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right font-mono font-bold">
                        {r.totalPcs ?? r.pcs ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(record.returnMaterials || []).length > 0 && (
              <div>
                <h3 className="font-bold text-[#0A0E1A] dark:text-white mb-2">
                  Material Return
                </h3>
                <table className="w-full border-collapse border border-[#E7E0D2] dark:border-white/[0.08]">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D]">
                      <th className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-left">
                        Material
                      </th>
                      <th className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right">
                        Issued
                      </th>
                      <th className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right">
                        Used
                      </th>
                      <th className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right">
                        Return
                      </th>
                      <th className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right">
                        Wastage
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {record.returnMaterials.map((m, i) => (
                      <tr key={i}>
                        <td className="p-2 border border-[#E7E0D2] dark:border-white/[0.08]">
                          {m.materialName} ({m.unit})
                        </td>
                        <td className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right font-mono">
                          {m.issuedQty}
                        </td>
                        <td className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right font-mono">
                          {m.usedQty}
                        </td>
                        <td className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right font-mono font-bold">
                          {m.returnQty}
                        </td>
                        <td className="p-2 border border-[#E7E0D2] dark:border-white/[0.08] text-right font-mono">
                          {m.shortQty ?? m.wastageQty ?? 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-between pt-3 border-t border-[#E7E0D2]/60 dark:border-white/[0.08] font-bold">
              <span>Remarks: {record.remarks || "-"}</span>
              <span>
                Batches: {record.noOfBatch} | Layers: {record.noOfLayers} | Pcs:{" "}
                {record.noOfPcs}
              </span>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
