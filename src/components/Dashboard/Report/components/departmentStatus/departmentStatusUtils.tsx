"use client";

import React, { useState } from "react";
import ExcelJS from "exceljs";
import { API_BASE_URL } from "@/lib/config";
import {
  Box,
  CheckCircle2,
  FileText,
  Layers,
  Package,
  Scissors,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { DepartmentBucket } from "../../services/departmentStatus.service";

export function getDeptIcon(name: string) {
  switch (name) {
    case "Production":
      return <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />;
    case "Cutting":
      return <Scissors className="w-4 h-4 text-rose-500 shrink-0" />;
    case "Pre Stitching":
      return <Layers className="w-4 h-4 text-cyan-500 shrink-0" />;
    case "Stitching":
      return <Package className="w-4 h-4 text-indigo-500 shrink-0" />;
    case "Pre Finishing":
      return <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />;
    case "Finishing":
      return <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0" />;
    case "Repairing":
      return <Wrench className="w-4 h-4 text-orange-500 shrink-0" />;
    default:
      return <Box className="w-4 h-4 text-slate-400 shrink-0" />;
  }
}

export function getNextDeptName(dept: string) {
  switch (dept) {
    case "Cutting":
    case "Pre Stitching":
      return "Stitching";
    case "Stitching":
    case "Pre Finishing":
      return "Finishing";
    case "Finishing":
      return "Stock-In";
    default:
      return "Next";
  }
}

export function ProgressRing({ pct }: { pct: number }) {
  const size = 54;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, pct));
  const offset = circ - (clamped / 100) * circ;
  const strokeColor =
    clamped >= 95 ? "#10b981" : clamped >= 50 ? "#3b82f6" : clamped > 0 ? "#60a5fa" : "#64748b";

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-slate-200 dark:text-white/10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[11px] font-black text-[#0A0E1A] dark:text-white">
        {clamped}%
      </span>
    </div>
  );
}

export function resolveLotImgSrc(src: string): string {
  if (!src) return "";
  if (src.startsWith("/api/")) {
    const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
    return `${origin}${src}`;
  }
  return src;
}

export function LotThumb({
  src,
  alt,
  sizeClass = "w-11 h-11",
}: {
  src: string;
  alt: string;
  sizeClass?: string;
}) {
  const [err, setErr] = useState(false);
  const resolved = resolveLotImgSrc(src);
  return (
    <div
      className={`${sizeClass} rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] overflow-hidden shrink-0 flex items-center justify-center`}
    >
      {resolved && !err ? (
        <img src={resolved} alt={alt} onError={() => setErr(true)} className="w-full h-full object-cover" />
      ) : (
        <FileText className="w-5 h-5 text-slate-400" />
      )}
    </div>
  );
}

export function appendDepartmentSheet(wb: ExcelJS.Workbook, dept: DepartmentBucket) {
  const sheetTitleMap: Record<string, string> = {
    Production: "ProductionDetail",
    "Pre Stitching": "PreStitching",
    "Pre Finishing": "PreFinishing",
  };
  const rawName = sheetTitleMap[dept.name] || dept.name.replace(/\s+/g, "");
  const safeName = rawName.replace(/[\\/?*[\]:]/g, "").slice(0, 31) || "Sheet";
  const ws = wb.addWorksheet(safeName);

  const isProd = dept.name === "Production";
  const nextDept = getNextDeptName(dept.name);
  const headers = isProd
    ? [
        "Production Target Code",
        "Lot No.",
        "Master Product SKU",
        "Product SKU",
        "Date (dd/mm/yyyy)",
        "Exp. Date (dd/mm/yyyy)",
        "Target Qty",
        "Order Qty",
        "Cut Qty",
        "Ord. Pending Qty",
        "Stock In Qty",
        "Pending Stock In Qty",
      ]
    : [
        "Lot No.",
        "Master Product SKU",
        "Product SKU",
        "Worksite",
        "Issue Date (dd/mm/yyyy)",
        "Last Return Date (dd/mm/yyyy)",
        "Issue Qty",
        "Completed Qty",
        "Short Qty",
        "Pending Qty",
        `Ready for ${nextDept}`,
        dept.name === "Finishing" ? "Stock In" : `Issued In ${nextDept}`,
      ];

  const headerRow = ws.addRow(headers);
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF9BC2E6" } };
    cell.font = { bold: true, size: 11, color: { argb: "FF000000" } };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFD0D7DE" } },
      bottom: { style: "thin", color: { argb: "FF8EA9DB" } },
      left: { style: "thin", color: { argb: "FFD0D7DE" } },
      right: { style: "thin", color: { argb: "FFD0D7DE" } },
    };
  });

  const numericStartCol = 7;
  if (dept.items.length > 0) {
    const colSums = new Array(headers.length).fill(0);
    dept.items.forEach((it, idx) => {
      const rowVals = isProd
        ? [
            idx + 1,
            it.lotNo,
            it.masterSku || "",
            it.productSku || "",
            it.date === "-" ? "" : it.date || "",
            it.expDate === "-" ? "" : it.expDate || "",
            Number(it.targetQty || 0),
            Number(it.orderQty || 0),
            Number(it.cutQty || 0),
            Number(it.orderPendingQty || 0),
            Number(it.stockInQty || 0),
            Number(it.pendingStockInQty || 0),
          ]
        : [
            it.lotNo,
            it.masterSku || "",
            it.productSku || "",
            it.worksiteType || "In House",
            it.issueDate === "-" ? "" : it.issueDate || "",
            it.lastReturnDate === "-" ? "" : it.lastReturnDate || "",
            Number(it.issued || 0),
            Number(it.completed || 0),
            Number(it.short || 0),
            Number(it.inProcess || 0),
            Number(it.readyForNext || 0),
            Number(it.issuedInNext || 0),
          ];

      rowVals.forEach((v, i) => {
        if (i + 1 >= numericStartCol) colSums[i] += Number(v || 0);
      });

      const row = ws.addRow(rowVals);
      row.eachCell((cell, colNumber) => {
        cell.font = { size: 10.5, color: { argb: "FF000000" } };
        cell.alignment = {
          vertical: "middle",
          horizontal:
            (isProd && colNumber === 1) || colNumber >= numericStartCol
              ? "right"
              : colNumber === 5 || colNumber === 6
              ? "center"
              : "left",
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFE5E7EB" } },
          bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
      });
    });

    const totalVals = headers.map((_, i) =>
      i === 0 ? "TOTAL" : i + 1 >= numericStartCol ? colSums[i] : ""
    );
    const totalRow = ws.addRow(totalVals);
    totalRow.height = 20;
    totalRow.eachCell((cell, colNumber) => {
      cell.font = { bold: true, size: 10.5, color: { argb: "FF000000" } };
      cell.alignment = {
        vertical: "middle",
        horizontal: colNumber >= numericStartCol ? "right" : "left",
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "double", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
    });
  }

  ws.columns.forEach((col, i) => {
    const headerLen = String(headers[i] || "").length;
    let maxLen = headerLen;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const len = String(cell.value ?? "").length;
      if (len > maxLen) maxLen = len;
    });
    col.width = Math.min(42, Math.max(12, maxLen + 4));
  });
}

export function appendDepartmentTableSheet(wb: ExcelJS.Workbook, dept: DepartmentBucket) {
  const safeName = dept.name.replace(/[\\/?*[\]:]/g, "").slice(0, 31) || "Sheet";
  const ws = wb.addWorksheet(safeName);

  const isProd = dept.name === "Production";
  const isCut = dept.name === "Cutting";
  const nextDept = getNextDeptName(dept.name);

  const headers = isProd
    ? [
        "Product SKU",
        "Lot No.",
        "Date",
        "Exp. Date",
        "Status",
        "Target Qty.",
        "Order Qty.",
        "Cut Qty.",
        "Ord. Pending Qty",
        "Short Qty.",
        "Stock In Qty.",
        "Pending Stock In.",
      ]
    : isCut
    ? [
        "Product SKU",
        "Lot No.",
        "Cutting Status",
        "Material",
        "Layer",
        "Issue Date",
        "Last Return Date",
        "Order Qty.",
        "Cut Qty.",
        "Return Qty.",
        "Short Qty.",
        "Pending Qty.",
        "Ready for Stitching",
        "Issued In Stitching",
      ]
    : [
        "Product SKU",
        "Lot No.",
        "Issue Date.",
        "Last Return Date.",
        "Issue Qty.",
        "Completed Qty.",
        "Short Qty.",
        "Pending Qty.",
        dept.name === "Finishing" ? "Ready for Stock In" : `Ready for ${nextDept}.`,
        dept.name === "Finishing" ? "Stock In" : `Issued In ${nextDept}.`,
      ];

  const headerRow = ws.addRow(headers);
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFB4C6E7" } };
    cell.font = { bold: true, size: 11, color: { argb: "FF000000" } };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFD0D7DE" } },
      bottom: { style: "thin", color: { argb: "FF8EA9DB" } },
      left: { style: "thin", color: { argb: "FFD0D7DE" } },
      right: { style: "thin", color: { argb: "FFD0D7DE" } },
    };
  });

  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: headers.length },
  };

  const numericStartCol = isProd ? 6 : isCut ? 8 : 5;
  if (dept.items.length > 0) {
    const colSums = new Array(headers.length).fill(0);
    dept.items.forEach((it) => {
      const rowVals = isProd
        ? [
            it.productSku || "",
            it.lotNo,
            it.date === "-" ? "" : it.date || "",
            it.expDate === "-" ? "" : it.expDate || "",
            it.worksiteType || "In House",
            Number(it.targetQty || 0),
            Number(it.orderQty || 0),
            Number(it.cutQty || 0),
            Number(it.orderPendingQty || 0),
            Number(it.shortQty || 0),
            Number(it.stockInQty || 0),
            Number(it.pendingStockInQty || 0),
          ]
        : isCut
        ? [
            it.productSku || "",
            it.lotNo,
            it.status || "Open",
            Number(it.issued || 0) > 0 ? "Issued" : "Pending",
            Number(it.cutQty || 0) > 0 || Number(it.completed || 0) > 0 ? "Done" : "Pending",
            it.issueDate === "-" ? "" : it.issueDate || "",
            it.lastReturnDate === "-" ? "" : it.lastReturnDate || "",
            Number(it.issued || 0),
            Number(it.cutQty || 0),
            Number(it.completed || 0),
            Number(it.short || 0),
            Number(it.inProcess || 0),
            Number(it.readyForNext || 0),
            Number(it.issuedInNext || 0),
          ]
        : [
            it.productSku || "",
            it.lotNo,
            it.issueDate === "-" ? "" : it.issueDate || "",
            it.lastReturnDate === "-" ? "" : it.lastReturnDate || "",
            Number(it.issued || 0),
            Number(it.completed || 0),
            Number(it.short || 0),
            Number(it.inProcess || 0),
            Number(it.readyForNext || 0),
            Number(it.issuedInNext || 0),
          ];

      rowVals.forEach((v, idx) => {
        if (idx + 1 >= numericStartCol) colSums[idx] += Number(v || 0);
      });

      const row = ws.addRow(rowVals);
      row.eachCell((cell, colNumber) => {
        cell.font = { size: 10.5, color: { argb: "FF000000" } };
        if (colNumber >= numericStartCol) {
          cell.numFmt = "0.00";
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
        cell.border = {
          top: { style: "thin", color: { argb: "FFE5E7EB" } },
          bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
      });
    });

    const totalVals = headers.map((_, idx) =>
      idx === 0 ? "TOTAL" : idx + 1 >= numericStartCol ? colSums[idx] : ""
    );
    const totalRow = ws.addRow(totalVals);
    totalRow.height = 20;
    totalRow.eachCell((cell, colNumber) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5E7EB" } };
      cell.font = { bold: true, size: 10.5, color: { argb: "FF000000" } };
      if (colNumber >= numericStartCol) {
        cell.numFmt = "0.00";
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
      cell.border = {
        top: { style: "thin", color: { argb: "FF9CA3AF" } },
        bottom: { style: "double", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FFD1D5DB" } },
        right: { style: "thin", color: { argb: "FFD1D5DB" } },
      };
    });
  }

  ws.columns.forEach((col, i) => {
    const headerLen = String(headers[i] || "").length;
    let maxLen = headerLen;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const len = String(cell.value ?? "").length;
      if (len > maxLen) maxLen = len;
    });
    col.width = Math.min(40, Math.max(12, maxLen + 5));
  });
}

export async function downloadWorkbook(wb: ExcelJS.Workbook, fileName: string) {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportDepartmentExcel(dept: DepartmentBucket) {
  const wb = new ExcelJS.Workbook();
  appendDepartmentTableSheet(wb, dept);
  await downloadWorkbook(wb, `${dept.name.toLowerCase().replace(/\s+/g, "-")}-status.xlsx`);
}
