"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Download, RotateCcw, Scissors, Loader2, Filter } from "lucide-react";
import ExcelJS from "exceljs";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import Pagination from "@/components/ui/Pagination";
import { downloadWorkbook } from "./components/departmentStatus/departmentStatusUtils";
import {
  CuttingBalanceFabricRow,
  CuttingBalanceUnitTotal,
  getCuttingBalanceFabrics,
} from "./services/cuttingBalanceFabrics.service";

const formatQty = (val: number | undefined | null) => {
  const num = Number(val || 0);
  return num.toFixed(2);
};

export default function CuttingBalanceFabricsView() {
  const [selectedLot, setSelectedLot] = useState<string>("");
  const [selectedMaterial, setSelectedMaterial] = useState<string>("");
  const [items, setItems] = useState<CuttingBalanceFabricRow[]>([]);
  const [totalsByUnit, setTotalsByUnit] = useState<CuttingBalanceUnitTotal[]>([]);
  const [lotNumbers, setLotNumbers] = useState<string[]>([]);
  const [materials, setMaterials] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const loadData = useCallback(async (lotNo: string, materialSku: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCuttingBalanceFabrics({
        lotNo: lotNo || undefined,
        materialSku: materialSku || undefined,
      });
      setItems(data.items || []);
      setTotalsByUnit(data.totalsByUnit || []);
      if (data.filterOptions) {
        setLotNumbers(data.filterOptions.lotNumbers || []);
        setMaterials(data.filterOptions.materials || []);
      }
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load cutting balance fabrics");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(selectedLot, selectedMaterial);
  }, [selectedLot, selectedMaterial, loadData]);

  const lotOptions: ThemeSelectOption[] = useMemo(
    () => [
      { value: "", label: "Select Lot No..." },
      ...lotNumbers.map((lot) => ({ value: lot, label: lot })),
    ],
    [lotNumbers]
  );

  const materialOptions: ThemeSelectOption[] = useMemo(
    () => [
      { value: "", label: "Select Material..." },
      ...materials.map((mat) => ({ value: mat, label: mat })),
    ],
    [materials]
  );

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const paginatedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, page, pageSize]);

  const handleReset = () => {
    setSelectedLot("");
    setSelectedMaterial("");
    setPage(1);
  };

  const handleExportExcel = async () => {
    if (!items.length || isExporting) return;
    setIsExporting(true);
    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Cutting Balance Fabrics");

      worksheet.columns = [
        { header: "No.", key: "no", width: 8 },
        { header: "Lot No.", key: "lotNo", width: 14 },
        { header: "Product SKU", key: "productSku", width: 32 },
        { header: "Cut Qty.", key: "cutQty", width: 12 },
        { header: "Cut Pcs.", key: "cutPcs", width: 12 },
        { header: "Material SKU", key: "materialSku", width: 30 },
        { header: "Unit", key: "unit", width: 8 },
        { header: "Issue Qty.", key: "issueQty", width: 14 },
        { header: "Used Qty.", key: "usedQty", width: 14 },
        { header: "Short Qty.", key: "shortQty", width: 14 },
        { header: "Return Qty.", key: "returnQty", width: 14 },
        { header: "Balance Qty.", key: "balanceQty", width: 14 },
      ];

      const numericKeys = new Set(["cutQty", "cutPcs", "issueQty", "usedQty", "shortQty", "returnQty", "balanceQty"]);
      const thinBorder = {
        top: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
        left: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
        bottom: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
        right: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
      };

      const headerRow = worksheet.getRow(1);
      headerRow.height = 22;
      headerRow.eachCell((cell, colNumber) => {
        const colKey = worksheet.columns[colNumber - 1]?.key as string;
        cell.font = { bold: true, color: { argb: "FF000000" }, size: 11 };
        cell.alignment = {
          vertical: "middle",
          horizontal: numericKeys.has(colKey) ? "right" : "left",
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD9D9D9" } },
          bottom: { style: "thin", color: { argb: "FF000000" } },
          left: { style: "thin", color: { argb: "FFD9D9D9" } },
          right: { style: "thin", color: { argb: "FFD9D9D9" } },
        };
      });

      items.forEach((row, idx) => {
        const lots = row.lots.length ? row.lots : [null];
        const startRowNumber = worksheet.rowCount + 1;

        lots.forEach((lot, lotIdx) => {
          const excelRow = worksheet.addRow({
            no: lotIdx === 0 ? idx + 1 : "",
            lotNo: lot ? lot.lotNo : "-",
            productSku: lot ? lot.productSku || "-" : "-",
            cutQty: lot ? Number(formatQty(lot.cutQty)) : 0,
            cutPcs: lot ? Number(formatQty(lot.cutPcs)) : 0,
            materialSku: row.materialSku,
            unit: row.unit,
            issueQty: lotIdx === 0 ? Number(formatQty(row.issueQty)) : "",
            usedQty: lot ? Number(formatQty(lot.usedQty)) : 0,
            shortQty: lot ? Number(formatQty(lot.shortQty)) : 0,
            returnQty: lot ? Number(formatQty(lot.returnQty)) : 0,
            balanceQty: lotIdx === 0 ? Number(formatQty(row.balanceQty)) : "",
          });

          excelRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            const colKey = worksheet.columns[colNumber - 1]?.key as string;
            cell.border = thinBorder;
            cell.font = { color: { argb: "FF000000" }, size: 11 };
            if (colKey === "no") {
              cell.alignment = { vertical: "middle", horizontal: "right" };
            } else if (numericKeys.has(colKey)) {
              cell.alignment = { vertical: "middle", horizontal: "right" };
              if (typeof cell.value === "number") {
                cell.numFmt = "0.00";
              }
            } else {
              cell.alignment = { vertical: "middle", horizontal: "left" };
            }
          });
        });

        const endRowNumber = worksheet.rowCount;
        if (endRowNumber > startRowNumber) {
          worksheet.mergeCells(startRowNumber, 1, endRowNumber, 1);
          const mergedNoCell = worksheet.getCell(startRowNumber, 1);
          mergedNoCell.alignment = { vertical: "middle", horizontal: "right" };
        }
      });

      if (totalsByUnit.length > 0) {
        const totalStartRow = worksheet.rowCount + 1;
        totalsByUnit.forEach((t, tIdx) => {
          const totalRow = worksheet.addRow({
            no: tIdx === 0 ? "Total" : "",
            lotNo: "",
            productSku: "",
            cutQty: "",
            cutPcs: "",
            materialSku: "",
            unit: t.unit,
            issueQty: Number(formatQty(t.issueQty)),
            usedQty: Number(formatQty(t.usedQty)),
            shortQty: Number(formatQty(t.shortQty)),
            returnQty: Number(formatQty(t.returnQty)),
            balanceQty: Number(formatQty(t.balanceQty)),
          });

          totalRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            const colKey = worksheet.columns[colNumber - 1]?.key as string;
            cell.font = { bold: true, color: { argb: "FF000000" }, size: 11 };
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFEAEAEA" },
            };
            if (tIdx === 0) {
              cell.border = {
                top: { style: "thin", color: { argb: "FF000000" } },
              };
            }
            if (numericKeys.has(colKey)) {
              cell.alignment = { vertical: "middle", horizontal: "right" };
              if (typeof cell.value === "number") {
                cell.numFmt = "0.00";
              }
            } else {
              cell.alignment = { vertical: "middle", horizontal: "left" };
            }
          });
        });

        const totalEndRow = worksheet.rowCount;
        if (totalEndRow > totalStartRow) {
          worksheet.mergeCells(totalStartRow, 1, totalEndRow, 1);
        }
        const mergedTotalCell = worksheet.getCell(totalStartRow, 1);
        mergedTotalCell.alignment = { vertical: "top", horizontal: "left" };
      }

      const dateStr = new Date().toISOString().slice(0, 10);
      await downloadWorkbook(workbook, `cutting-balance-fabrics-${dateStr}.xlsx`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <DashboardLayout title="Cutting Balance Fabrics">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden w-full">
        {/* Top Header Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-5 sm:px-6 py-4 sm:py-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full border border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#E8C16D]/10 flex items-center justify-center text-[#6A4D1D] dark:text-[#E8C16D] shrink-0">
              <Scissors className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight leading-tight">
                Cutting Balance Fabrics
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                List out all balance fabrics, Lotwise.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={isLoading || isExporting || items.length === 0}
            className="shrink-0 h-10 px-4 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold inline-flex items-center gap-2 cursor-pointer hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 transition-all shadow-xs"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Export</span>
          </button>
        </section>

        {/* Filter Bar Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 shadow-sm flex flex-wrap items-center gap-2.5 w-full">
          <div className="w-9 h-9 rounded-full border border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#E8C16D]/10 flex items-center justify-center text-[#6A4D1D] dark:text-[#E8C16D] shrink-0">
            <Filter className="w-3.5 h-3.5" />
          </div>

          <div className="w-44 sm:w-48">
            <ThemeSelectDropdown
              value={selectedLot}
              onChange={setSelectedLot}
              options={lotOptions}
              placeholder="Select Lot No..."
              searchable
              usePortal
              searchPlaceholder="Search Lot No..."
              ariaLabel="Select Lot No"
              className="w-full"
              buttonClassName="h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div className="w-48 sm:w-56">
            <ThemeSelectDropdown
              value={selectedMaterial}
              onChange={setSelectedMaterial}
              options={materialOptions}
              placeholder="Select Material..."
              searchable
              usePortal
              searchPlaceholder="Search Material..."
              ariaLabel="Select Material"
              className="w-full"
              buttonClassName="h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div className="ml-auto flex items-center">
            <button
              type="button"
              onClick={handleReset}
              disabled={!selectedLot && !selectedMaterial}
              title="Reset filters"
              aria-label="Reset filters"
              className="w-9 h-9 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400 inline-flex items-center justify-center cursor-pointer hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Main Table Card */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto dark:[color-scheme:dark]">
            <table className="w-full min-w-[1120px] border-collapse text-left">
              <thead className="sticky top-0 z-10 border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D] whitespace-nowrap">
                <tr>
                  <th className="w-14 px-3 py-3 text-center">No.</th>
                  <th className="min-w-[270px] px-3 py-3">Lot No.</th>
                  <th className="min-w-[210px] px-3 py-3">Material SKU.</th>
                  <th className="w-28 px-3 py-3 text-right">Issue Qty.</th>
                  <th className="w-32 px-3 py-3">Lot No.</th>
                  <th className="w-28 px-3 py-3 text-right">Used Qty.</th>
                  <th className="w-28 px-3 py-3 text-right">Short Qty.</th>
                  <th className="w-28 px-3 py-3 text-right">Return Qty.</th>
                  <th className="w-32 px-3 py-3 text-right">Balance Qty.</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#F0EAE0] text-xs sm:text-sm text-[#0A0E1A] dark:divide-white/[0.06] dark:text-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center">
                      <div className="inline-flex items-center gap-2 font-semibold text-slate-600 dark:text-slate-300">
                        <Loader2 className="h-5 w-5 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                        <span>Loading cutting balance fabrics...</span>
                      </div>
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center font-semibold text-rose-600 dark:text-rose-400">
                      {error}
                    </td>
                  </tr>
                ) : paginatedItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                        <Scissors className="h-8 w-8 opacity-40" />
                        <p className="text-sm font-semibold">No cutting balance fabrics found</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((row, rowIndex) => {
                    const serialNo = (page - 1) * pageSize + rowIndex + 1;
                    const lots = row.lots.length ? row.lots : [];
                    return (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.02]"
                      >
                        {/* No. */}
                        <td className="px-3 py-3 text-center font-bold text-[#0A0E1A] dark:text-slate-200">
                          {serialNo}
                        </td>

                        {/* Lot No. (with Cut Qty, Cut Pcs, Product SKU) */}
                        <td className="px-3 py-2 align-middle">
                          <div className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                            {lots.map((lot, idx) => (
                              <div
                                key={`${row.id}-left-${lot.lotNo}-${idx}`}
                                className="py-1.5 first:pt-0 last:pb-0"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                                  <span className="font-bold text-[#0A0E1A] dark:text-white">
                                    {lot.lotNo}
                                  </span>
                                  <div className="flex items-center gap-2.5 text-[11px] sm:text-xs text-slate-600 dark:text-slate-400">
                                    <span>
                                      Cut Qty.{" "}
                                      <strong className="font-bold text-[#0A0E1A] dark:text-slate-200">
                                        {formatQty(lot.cutQty)}
                                      </strong>
                                    </span>
                                    <span>
                                      Cut Pcs.{" "}
                                      <strong className="font-bold text-[#0A0E1A] dark:text-slate-200">
                                        {formatQty(lot.cutPcs)}
                                      </strong>
                                    </span>
                                  </div>
                                </div>
                                {lot.productSku ? (
                                  <div className="mt-0.5 text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-400">
                                    {lot.productSku}
                                  </div>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </td>

                        {/* Material SKU. */}
                        <td className="px-3 py-3 align-middle font-bold text-[#0A0E1A] dark:text-white">
                          {row.materialSku}
                        </td>

                        {/* Issue Qty. */}
                        <td className="px-3 py-3 text-right align-middle">
                          <div className="font-bold text-[#0A0E1A] dark:text-white">
                            {formatQty(row.issueQty)}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {row.unit}
                          </div>
                        </td>

                        {/* Lot No. (pill per lot) */}
                        <td className="px-3 py-2 align-middle">
                          <div className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                            {lots.map((lot, idx) => (
                              <div
                                key={`${row.id}-pill-${lot.lotNo}-${idx}`}
                                className="flex min-h-[40px] items-center py-1.5 first:pt-0 last:pb-0"
                              >
                                <span className="inline-flex items-center rounded-full border border-[#E7E0D2] bg-[#FAF8F3] px-2.5 py-0.5 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-100">
                                  {lot.lotNo}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>

                        {/* Used Qty. */}
                        <td className="px-3 py-2 text-right align-middle">
                          <div className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                            {lots.map((lot, idx) => (
                              <div
                                key={`${row.id}-used-${lot.lotNo}-${idx}`}
                                className="flex min-h-[40px] flex-col justify-center py-1.5 first:pt-0 last:pb-0"
                              >
                                <span className="font-bold text-[#0A0E1A] dark:text-white">
                                  {formatQty(lot.usedQty)}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                  {row.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>

                        {/* Short Qty. */}
                        <td className="px-3 py-2 text-right align-middle">
                          <div className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                            {lots.map((lot, idx) => (
                              <div
                                key={`${row.id}-short-${lot.lotNo}-${idx}`}
                                className="flex min-h-[40px] flex-col justify-center py-1.5 first:pt-0 last:pb-0"
                              >
                                <span
                                  className={
                                    lot.shortQty > 0
                                      ? "font-bold text-[#0A0E1A] dark:text-slate-100"
                                      : "font-semibold text-slate-400 dark:text-slate-500"
                                  }
                                >
                                  {formatQty(lot.shortQty)}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                  {row.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>

                        {/* Return Qty. */}
                        <td className="px-3 py-2 text-right align-middle">
                          <div className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                            {lots.map((lot, idx) => (
                              <div
                                key={`${row.id}-ret-${lot.lotNo}-${idx}`}
                                className="flex min-h-[40px] flex-col justify-center py-1.5 first:pt-0 last:pb-0"
                              >
                                <span
                                  className={
                                    lot.returnQty > 0
                                      ? "font-bold text-emerald-700 dark:text-emerald-400"
                                      : "font-semibold text-slate-400 dark:text-slate-500"
                                  }
                                >
                                  {formatQty(lot.returnQty)}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                  {row.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>

                        {/* Balance Qty. */}
                        <td className="px-3 py-3 text-right align-middle">
                          <div className="font-bold text-[#0A0E1A] dark:text-white">
                            {formatQty(row.balanceQty)}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {row.unit}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {totalsByUnit.length > 0 && !isLoading && (
                <tfoot className="sticky bottom-0 z-10 border-t border-[#E7E0D2] bg-[#FEFAEE] text-xs sm:text-sm font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white">
                  <tr>
                    <td colSpan={3} className="px-4 py-3 text-left font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                      Total
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="space-y-0.5">
                        {totalsByUnit.map((t) => (
                          <div key={`tot-issue-${t.unit}`} className="whitespace-nowrap">
                            <span>{formatQty(t.issueQty)}</span>{" "}
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              {t.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2.5" />
                    <td className="px-3 py-2.5 text-right">
                      <div className="space-y-0.5">
                        {totalsByUnit.map((t) => (
                          <div key={`tot-used-${t.unit}`} className="whitespace-nowrap">
                            <span>{formatQty(t.usedQty)}</span>{" "}
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              {t.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="space-y-0.5">
                        {totalsByUnit.map((t) => (
                          <div key={`tot-short-${t.unit}`} className="whitespace-nowrap">
                            <span>{formatQty(t.shortQty)}</span>{" "}
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              {t.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="space-y-0.5">
                        {totalsByUnit.map((t) => (
                          <div key={`tot-ret-${t.unit}`} className="whitespace-nowrap">
                            <span>{formatQty(t.returnQty)}</span>{" "}
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              {t.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="space-y-0.5">
                        {totalsByUnit.map((t) => (
                          <div key={`tot-bal-${t.unit}`} className="whitespace-nowrap">
                            <span>{formatQty(t.balanceQty)}</span>{" "}
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              {t.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Pagination Footer */}
          <Pagination
            page={page}
            totalPages={totalPages}
            totalRecords={items.length}
            total={items.length}
            pageSize={pageSize}
            limit={pageSize}
            itemName="records"
            variant="dark"
            options={[10, 20, 50, 100]}
            className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-none px-4 sm:px-6 py-3 sm:py-3.5 dark:border-white/[0.08] dark:bg-[#080B11] rounded-b-2xl"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            onLimitChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </section>
      </div>
    </DashboardLayout>
  );
}
