"use client";

import React from "react";
import type {
  DepartmentLotItem,
  DeptStageMetrics,
  PipelineLotRow,
} from "../../services/departmentStatus.service";
import { getNextDeptName, LotThumb, ProgressRing } from "./departmentStatusUtils";

export function BoardLotCard({
  deptName,
  item,
  onClick,
}: {
  deptName: string;
  item: DepartmentLotItem;
  onClick?: () => void;
}) {
  const isProd = deptName === "Production";
  const badge = item.worksiteType?.toLowerCase().includes("out") ? "O" : "I";
  const shortPct = item.issued > 0 ? Math.round((item.short / item.issued) * 100) : 0;

  return (
    <div
      onClick={onClick}
      className={`rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3]/60 dark:bg-[#14171F] ${
        isProd ? "p-4 space-y-3.5" : "p-3.5 space-y-3"
      } ${onClick ? "cursor-pointer hover:border-[#E8C16D] transition-colors" : ""}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-black text-[#0A0E1A] dark:text-white">{item.lotNo}</span>
        <span className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
          SKU. {item.productSku}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col items-center gap-1">
          <LotThumb src={item.imageUrl} alt={item.productSku} sizeClass="w-[58px] h-[58px]" />
          {!isProd && (
            <span className="w-5 h-5 rounded-full border border-[#E7E0D2] dark:border-white/20 bg-white dark:bg-[#080B11] text-[10px] font-black text-[#0A0E1A] dark:text-white flex items-center justify-center">
              {badge}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 flex-1 text-[11px]">
          <div>
            <div className="text-slate-600 dark:text-slate-400 font-semibold">
              {isProd ? "Date" : "Issue Date"}
            </div>
            <div className="font-extrabold text-[#0A0E1A] dark:text-white">{item.issueDate}</div>
          </div>
          <div>
            <div className="text-slate-600 dark:text-slate-400 font-semibold">
              {isProd ? "Exp. Date" : "Last Return"}
            </div>
            <div className="font-extrabold text-[#0A0E1A] dark:text-white">
              {item.lastReturnDate}
            </div>
          </div>
        </div>

        <ProgressRing pct={item.progressPct} />
      </div>

      {isProd ? (
        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
          <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-2">
            <div className="text-slate-600 dark:text-slate-400 font-semibold">Total</div>
            <div className="font-black text-sky-600 dark:text-sky-500">{item.issued}</div>
          </div>
          <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-2">
            <div className="text-slate-600 dark:text-slate-400 font-semibold">Production</div>
            <div className="font-black text-orange-600 dark:text-orange-500">{item.completed}</div>
          </div>
          <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-2">
            <div className="text-slate-600 dark:text-slate-400 font-semibold">Pending</div>
            <div className="font-black text-rose-600 dark:text-rose-500">{item.inProcess}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
            <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1">
              <div className="text-slate-600 dark:text-slate-400 font-semibold">Issue</div>
              <div className="font-black text-sky-600 dark:text-sky-500">{item.issued}</div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1">
              <div className="text-slate-600 dark:text-slate-400 font-semibold">In-Process</div>
              <div className="font-black text-orange-600 dark:text-orange-500">{item.inProcess}</div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1">
              <div className="text-slate-600 dark:text-slate-400 font-semibold">Completed</div>
              <div className="font-black text-emerald-600 dark:text-emerald-500">
                {item.completed}
              </div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1">
              <div className="text-slate-600 dark:text-slate-400 font-semibold">Short</div>
              <div className="font-black text-rose-600 dark:text-rose-500">
                {item.short} ({shortPct}%)
              </div>
            </div>
          </div>

          <div
            className={`grid ${
              deptName === "Cutting" ? "grid-cols-3" : "grid-cols-2"
            } gap-1.5 text-center text-[10px]`}
          >
            <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1 px-1">
              <div className="text-slate-600 dark:text-slate-400 font-semibold">
                Ready for issue
              </div>
              <div className="font-black text-[#0A0E1A] dark:text-white">{item.readyForNext}</div>
            </div>
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 py-1 px-1">
              <div className="text-emerald-600 dark:text-emerald-400">Issued in next</div>
              <div className="font-black text-emerald-600 dark:text-emerald-400">
                {item.issuedInNext}
              </div>
            </div>
            {deptName === "Cutting" && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 py-1 px-1">
                <div className="text-amber-600 dark:text-amber-400">In job work</div>
                <div className="font-black text-amber-600 dark:text-amber-400">
                  {item.inJobWork}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function ProductionTable({ items }: { items: DepartmentLotItem[] }) {
  const sum = (k: keyof DepartmentLotItem) => items.reduce((s, r) => s + Number(r[k] || 0), 0);
  return (
    <table className="w-full text-left border-collapse text-xs min-w-[1050px]">
      <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
        <tr>
          <th className="py-2.5 px-3">No.</th>
          <th className="py-2.5 px-2" />
          <th className="py-2.5 px-3">Product SKU</th>
          <th className="py-2.5 px-3">Lot No.</th>
          <th className="py-2.5 px-3">Date.</th>
          <th className="py-2.5 px-3">Exp. Date.</th>
          <th className="py-2.5 px-3">Status.</th>
          <th className="py-2.5 px-3 text-right">Target Qty.</th>
          <th className="py-2.5 px-3 text-right">Order Qty.</th>
          <th className="py-2.5 px-3 text-right">Cut Qty.</th>
          <th className="py-2.5 px-3 text-right">Ord. Pending Qty.</th>
          <th className="py-2.5 px-3 text-right">Short Qty.</th>
          <th className="py-2.5 px-3 text-right">Stock In Qty.</th>
          <th className="py-2.5 px-3 text-right">Pending Stock In.</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
        {items.map((it, idx) => (
          <tr key={it.lotNo} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
            <td className="py-2 px-3 text-slate-400 font-semibold">{idx + 1}</td>
            <td className="py-2 px-2">
              <LotThumb src={it.imageUrl} alt={it.productSku} />
            </td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.productSku}</td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.lotNo}</td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.date}</td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.expDate}</td>
            <td className="py-2 px-3 font-bold text-amber-500">{it.worksiteType}</td>
            <td className="py-2 px-3 text-right font-bold">{it.targetQty}</td>
            <td className="py-2 px-3 text-right font-bold">{it.orderQty}</td>
            <td className="py-2 px-3 text-right font-bold">{it.cutQty}</td>
            <td className="py-2 px-3 text-right font-bold text-amber-500">{it.orderPendingQty}</td>
            <td className="py-2 px-3 text-right font-bold text-rose-500">{it.shortQty}</td>
            <td className="py-2 px-3 text-right font-bold text-emerald-500">{it.stockInQty}</td>
            <td className="py-2 px-3 text-right font-bold">{it.pendingStockInQty}</td>
          </tr>
        ))}
      </tbody>
      <tfoot className="sticky bottom-0 z-10 bg-[#FAF8F3] dark:bg-[#14171F] border-t border-[#E7E0D2] dark:border-white/[0.08] font-black text-[#0A0E1A] dark:text-white">
        <tr>
          <td colSpan={7} className="py-2.5 px-3">
            Total. {items.length}
          </td>
          <td className="py-2.5 px-3 text-right">{sum("targetQty")}</td>
          <td className="py-2.5 px-3 text-right">{sum("orderQty")}</td>
          <td className="py-2.5 px-3 text-right">{sum("cutQty")}</td>
          <td className="py-2.5 px-3 text-right text-amber-500">{sum("orderPendingQty")}</td>
          <td className="py-2.5 px-3 text-right text-rose-500">{sum("shortQty")}</td>
          <td className="py-2.5 px-3 text-right text-emerald-500">{sum("stockInQty")}</td>
          <td className="py-2.5 px-3 text-right">{sum("pendingStockInQty")}</td>
        </tr>
      </tfoot>
    </table>
  );
}

export function CuttingTable({ items }: { items: DepartmentLotItem[] }) {
  const sum = (k: keyof DepartmentLotItem) => items.reduce((s, r) => s + Number(r[k] || 0), 0);
  return (
    <table className="w-full text-left border-collapse text-xs min-w-[1050px]">
      <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
        <tr>
          <th className="py-2.5 px-3">No.</th>
          <th className="py-2.5 px-2" />
          <th className="py-2.5 px-3">Product SKU</th>
          <th className="py-2.5 px-3">Lot No.</th>
          <th className="py-2.5 px-3">Status</th>
          <th className="py-2.5 px-3">Issue Date.</th>
          <th className="py-2.5 px-3">Last Return Date.</th>
          <th className="py-2.5 px-3 text-right">Order Qty.</th>
          <th className="py-2.5 px-3 text-right">Cut Qty.</th>
          <th className="py-2.5 px-3 text-right">Return Qty.</th>
          <th className="py-2.5 px-3 text-right">Short Qty.</th>
          <th className="py-2.5 px-3 text-right">Pending Qty.</th>
          <th className="py-2.5 px-3 text-right">Ready for Stitching.</th>
          <th className="py-2.5 px-3 text-right">Issued In Stitching.</th>
          <th className="py-2.5 px-3 text-right">Issued In Job Work.</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
        {items.map((it, idx) => (
          <tr key={it.lotNo} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
            <td className="py-2 px-3 text-slate-400 font-semibold">{idx + 1}</td>
            <td className="py-2 px-2">
              <LotThumb src={it.imageUrl} alt={it.productSku} />
            </td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.productSku}</td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.lotNo}</td>
            <td className="py-2 px-3">
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-bold">
                {it.status || "Open"}
              </span>
            </td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.issueDate}</td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.lastReturnDate}</td>
            <td className="py-2 px-3 text-right font-bold">{it.issued}</td>
            <td className="py-2 px-3 text-right font-bold">{it.cutQty}</td>
            <td className="py-2 px-3 text-right font-bold text-emerald-500">{it.completed}</td>
            <td className="py-2 px-3 text-right font-bold text-rose-500">{it.short}</td>
            <td className="py-2 px-3 text-right font-bold text-amber-500">{it.inProcess}</td>
            <td className="py-2 px-3 text-right font-bold text-sky-500">{it.readyForNext}</td>
            <td className="py-2 px-3 text-right font-bold">{it.issuedInNext}</td>
            <td className="py-2 px-3 text-right font-bold">{it.inJobWork}</td>
          </tr>
        ))}
      </tbody>
      <tfoot className="sticky bottom-0 z-10 bg-[#FAF8F3] dark:bg-[#14171F] border-t border-[#E7E0D2] dark:border-white/[0.08] font-black text-[#0A0E1A] dark:text-white">
        <tr>
          <td colSpan={7} className="py-2.5 px-3">
            Total. {items.length}
          </td>
          <td className="py-2.5 px-3 text-right">{sum("issued")}</td>
          <td className="py-2.5 px-3 text-right">{sum("cutQty")}</td>
          <td className="py-2.5 px-3 text-right text-emerald-500">{sum("completed")}</td>
          <td className="py-2.5 px-3 text-right text-rose-500">{sum("short")}</td>
          <td className="py-2.5 px-3 text-right text-amber-500">{sum("inProcess")}</td>
          <td className="py-2.5 px-3 text-right text-sky-500">{sum("readyForNext")}</td>
          <td className="py-2.5 px-3 text-right">{sum("issuedInNext")}</td>
          <td className="py-2.5 px-3 text-right">{sum("inJobWork")}</td>
        </tr>
      </tfoot>
    </table>
  );
}

export function StageTable({ deptName, items }: { deptName: string; items: DepartmentLotItem[] }) {
  const sum = (k: keyof DepartmentLotItem) => items.reduce((s, r) => s + Number(r[k] || 0), 0);
  const nextDept = getNextDeptName(deptName);
  return (
    <table className="w-full text-left border-collapse text-xs min-w-[950px]">
      <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
        <tr>
          <th className="py-2.5 px-3">No.</th>
          <th className="py-2.5 px-2" />
          <th className="py-2.5 px-3">Product SKU</th>
          <th className="py-2.5 px-3">Lot No.</th>
          <th className="py-2.5 px-3">Issue Date.</th>
          <th className="py-2.5 px-3">Last Return Date.</th>
          <th className="py-2.5 px-3 text-right">Issue Qty.</th>
          <th className="py-2.5 px-3 text-right">Completed Qty.</th>
          <th className="py-2.5 px-3 text-right">Short Qty.</th>
          <th className="py-2.5 px-3 text-right">Pending Qty.</th>
          <th className="py-2.5 px-3 text-right">Ready for {nextDept}.</th>
          <th className="py-2.5 px-3 text-right">
            {nextDept === "Stock-In" ? "Stock In." : `Issued In ${nextDept}.`}
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
        {items.map((it, idx) => (
          <tr key={it.lotNo} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
            <td className="py-2 px-3 text-slate-400 font-semibold">{idx + 1}</td>
            <td className="py-2 px-2">
              <LotThumb src={it.imageUrl} alt={it.productSku} />
            </td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.productSku}</td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.lotNo}</td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.issueDate}</td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.lastReturnDate}</td>
            <td className="py-2 px-3 text-right font-bold">{it.issued}</td>
            <td className="py-2 px-3 text-right font-bold text-emerald-500">{it.completed}</td>
            <td className="py-2 px-3 text-right font-bold text-rose-500">{it.short}</td>
            <td className="py-2 px-3 text-right font-bold text-amber-500">{it.inProcess}</td>
            <td className="py-2 px-3 text-right font-bold text-sky-500">{it.readyForNext}</td>
            <td className="py-2 px-3 text-right font-bold">{it.issuedInNext}</td>
          </tr>
        ))}
      </tbody>
      <tfoot className="sticky bottom-0 z-10 bg-[#FAF8F3] dark:bg-[#14171F] border-t border-[#E7E0D2] dark:border-white/[0.08] font-black text-[#0A0E1A] dark:text-white">
        <tr>
          <td colSpan={6} className="py-2.5 px-3">
            Total. {items.length}
          </td>
          <td className="py-2.5 px-3 text-right">{sum("issued")}</td>
          <td className="py-2.5 px-3 text-right text-emerald-500">{sum("completed")}</td>
          <td className="py-2.5 px-3 text-right text-rose-500">{sum("short")}</td>
          <td className="py-2.5 px-3 text-right text-amber-500">{sum("inProcess")}</td>
          <td className="py-2.5 px-3 text-right text-sky-500">{sum("readyForNext")}</td>
          <td className="py-2.5 px-3 text-right">{sum("issuedInNext")}</td>
        </tr>
      </tfoot>
    </table>
  );
}

export function PipelineMatrixView({
  pipelineLots,
  pipelineStages,
  onClickProduction,
  onClickCutting,
  onClickStage,
}: {
  pipelineLots: PipelineLotRow[];
  pipelineStages: string[];
  onClickProduction?: (lotNo: string) => void;
  onClickCutting?: (lotNo: string) => void;
  onClickStage?: (dept: string, lotNo: string) => void;
}) {
  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden">
      <div className="shrink-0 px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
        <span className="font-bold text-slate-400">Legend:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-sky-500" />
          Ready to send
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-teal-400" />
          Sent to next
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
          Short / damaged
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" />
          In process
        </span>
      </div>

      <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
        <table className="w-full text-left border-collapse text-xs min-w-[1150px]">
          <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
            <tr>
              <th className="py-2.5 px-3 w-[230px] border-r border-[#E7E0D2] dark:border-white/[0.06]">
                Production detail
              </th>
              {pipelineStages.map((st) => (
                <th
                  key={st}
                  className="py-2.5 px-3 border-r border-[#E7E0D2] dark:border-white/[0.06] last:border-r-0"
                >
                  {st}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
            {pipelineLots.map((lot) => (
              <tr key={lot.lotNo} className="align-top">
                <td
                  onClick={() => onClickProduction?.(lot.lotNo)}
                  className="p-3 border-r border-[#E7E0D2] dark:border-white/[0.06] space-y-2 cursor-pointer hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <LotThumb src={lot.imageUrl} alt={lot.productSku} />
                      <div className="min-w-0">
                        <div className="font-black text-[#0A0E1A] dark:text-white">{lot.lotNo}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {lot.productSku}
                        </div>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                      {lot.worksiteType}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-center">
                    <div className="rounded-lg bg-[#FAF8F3] dark:bg-[#14171F] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1 px-1.5">
                      <div className="font-black text-[#0A0E1A] dark:text-white">
                        {lot.targetQty}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        Target qty
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#FAF8F3] dark:bg-[#14171F] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1 px-1.5">
                      <div className="font-black text-[#0A0E1A] dark:text-white">
                        {lot.orderQty}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        Order qty
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#FAF8F3] dark:bg-[#14171F] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1 px-1.5">
                      <div className="font-black text-teal-600 dark:text-teal-500">
                        {lot.stockInQty}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        Stock in
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#FAF8F3] dark:bg-[#14171F] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1 px-1.5">
                      <div className="font-black text-rose-600 dark:text-rose-500">
                        {lot.pendingStockInQty}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        Pend. stock in
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                    <span>
                      Date: <strong className="text-[#0A0E1A] dark:text-white">{lot.date}</strong>
                    </span>
                    <span>
                      Exp: <strong className="text-[#0A0E1A] dark:text-white">{lot.expDate}</strong>
                    </span>
                  </div>
                </td>

                {pipelineStages.map((st) => {
                  const s: DeptStageMetrics | undefined = lot.stages?.[st];
                  const active = s && s.active;
                  const total = Math.max(1, s?.issued || 0);
                  const sentPct = active ? Math.min(100, (s.completed / total) * 100) : 0;
                  const procPct = active ? Math.min(100 - sentPct, (s.inProcess / total) * 100) : 0;
                  const shortPct = active
                    ? Math.min(100 - sentPct - procPct, (s.short / total) * 100)
                    : 0;
                  return (
                    <td
                      key={st}
                      onClick={
                        active
                          ? () => {
                              if (st === "Cutting") onClickCutting?.(lot.lotNo);
                              else onClickStage?.(st, lot.lotNo);
                            }
                          : undefined
                      }
                      className={`p-3 border-r border-[#E7E0D2] dark:border-white/[0.06] last:border-r-0 ${
                        active
                          ? "cursor-pointer hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.03] transition-colors"
                          : ""
                      }`}
                    >
                      {active ? (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                            <span>
                              In.{" "}
                              <strong className="text-[#0A0E1A] dark:text-white">
                                {s.issueDate}
                              </strong>
                            </span>
                            <span>
                              Out.{" "}
                              <strong className="text-[#0A0E1A] dark:text-white">
                                {s.lastReturnDate}
                              </strong>
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <div>
                              <div className="text-[10px] text-slate-600 dark:text-slate-400 uppercase font-bold">
                                Issued
                              </div>
                              <div className="text-sm font-black text-[#0A0E1A] dark:text-white">
                                {s.issued}
                              </div>
                            </div>
                            <span className="text-slate-500 dark:text-slate-400">→</span>
                            <div className="text-right">
                              <div className="text-[10px] text-slate-600 dark:text-slate-400 uppercase font-bold">
                                Completed
                              </div>
                              <div className="text-sm font-black text-[#0A0E1A] dark:text-white">
                                {s.completed}
                              </div>
                            </div>
                          </div>

                          <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden flex">
                            <div className="h-full bg-teal-400" style={{ width: `${sentPct}%` }} />
                            <div className="h-full bg-amber-400" style={{ width: `${procPct}%` }} />
                            <div className="h-full bg-rose-500" style={{ width: `${shortPct}%` }} />
                          </div>

                          <div className="space-y-1 text-[11px] font-semibold">
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                <span className="w-2 h-2 rounded-xs bg-amber-400" /> In process
                              </span>
                              <strong className="text-[#0A0E1A] dark:text-white">
                                {s.inProcess}
                              </strong>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                <span className="w-2 h-2 rounded-xs bg-sky-500" /> Ready for{" "}
                                {getNextDeptName(st)}
                              </span>
                              <strong className="text-[#0A0E1A] dark:text-white">
                                {s.readyForNext}
                              </strong>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                <span className="w-2 h-2 rounded-xs bg-rose-500" /> Short
                              </span>
                              <strong className="text-[#0A0E1A] dark:text-white">{s.short}</strong>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="h-24" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
