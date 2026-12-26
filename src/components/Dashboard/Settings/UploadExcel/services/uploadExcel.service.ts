import ExcelJS from "exceljs";
import { selectedSkus } from "../skuFilters";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { productService } from "@/components/Dashboard/Products/ManageProducts/services/product.service";
import {
  productCategoryOptions as formProductCategoryOptions,
  getSubCategoryOptionsForCategory,
  SUBCATEGORY_BY_CATEGORY,
  defaultColorPresets,
} from "@/components/Dashboard/Products/ManageProducts/constants/product.constants";
import { buildMergedOptions } from "@/utils/dropdownOptions.utils";
import { materialService } from "@/components/Dashboard/Materials/ManageMaterials/services/material.service";
import { materialVariantService } from "@/components/Dashboard/Materials/ManageMaterials/services/materialVariant.service";
import { warehouseService } from "@/components/Dashboard/Warehouse/services/warehouse.service";
import { getInventories } from "@/components/Dashboard/Products/Inventory/services/inventory.service";
import { ledgerService } from "@/components/Dashboard/Settings/ManageCompany/LedgerBook/services/ledger.service";
import { BLANK_LEDGER_HEADERS } from "@/components/Dashboard/Settings/ManageCompany/LedgerBook/utils/excelTemplate";
import { salariedEmployeeService } from "@/components/Dashboard/Settings/ManageCompany/SalariedEmployee/services/salariedEmployee.service";
import { BLANK_ATTENDANCE_HEADERS } from "@/components/Dashboard/Settings/ManageCompany/SalariedEmployee/utils/attendanceTemplate";
import { companyService } from "@/components/Dashboard/Settings/ManageCompany/CompanyProfile/services/company.service";
import { employeeService } from "@/components/Dashboard/Settings/ManageCompany/EmployeeProfile/services/employee.service";
import { purchaseChallanService } from "@/components/Dashboard/Purchase/PurchaseChallan/services/purchaseChallan.service";
import { challanService } from "@/components/Dashboard/OfflineSales/SalesChallan/services/challan.service";
import type { ProfileKey } from "../constants/uploadExcel.constants";
import { getUpdateIdColumn, validateUpdateFile } from "./validateUpdateFile";
import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

/** Fetch all employee pages so Excel export/update lookup never truncates at page 1. */
async function fetchAllEmployeesForExcel(): Promise<any[]> {
  const firstRes = await employeeService.getEmployees({ page: 1, pageSize: 1000 });
  const items: any[] = Array.isArray(firstRes?.data) ? [...firstRes.data] : [];
  const totalPages = Number(firstRes?.meta?.totalPages || 1);
  if (totalPages > 1) {
    const restPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        employeeService.getEmployees({ page: i + 2, pageSize: 1000 }).catch(() => ({ data: [] }))
      )
    );
    restPages.forEach((r) => {
      if (Array.isArray(r?.data)) items.push(...r.data);
    });
  }
  return items;
}

/** Remember single selected month from Salaried attendance download for partial Upload & Update. */
let lastSelectedSalariedMonth: string | null = null;

/** Fetch all salaried employee pages so Excel export/update lookup never truncates at page 1. */
async function fetchAllSalariedEmployeesForExcel(): Promise<any[]> {
  const firstRes = await salariedEmployeeService.getSalariedEmployees({ page: 1, pageSize: 1000 });
  const items: any[] = Array.isArray(firstRes?.data) ? [...firstRes.data] : [];
  const totalPages = Number(firstRes?.meta?.totalPages || 1);
  if (totalPages > 1) {
    const restPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        salariedEmployeeService.getSalariedEmployees({ page: i + 2, pageSize: 1000 }).catch(() => ({ data: [] }))
      )
    );
    restPages.forEach((r) => {
      if (Array.isArray(r?.data)) items.push(...r.data);
    });
  }
  return items;
}

/** Fetch all purchase challan pages so Excel export and update lookup never truncate at page 1. */
async function fetchAllPurchaseChallansForExcel(): Promise<any[]> {
  const limit = 500;
  const firstRes = await purchaseChallanService.getChallans({ page: 1, limit } as any);
  const items: any[] = Array.isArray(firstRes?.data) ? [...firstRes.data] : [];
  const total = Number(firstRes?.meta?.total || items.length);
  const totalPages = Math.ceil(total / limit);
  if (totalPages > 1) {
    const restPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        purchaseChallanService.getChallans({ page: i + 2, limit } as any).catch(() => ({ data: [] }))
      )
    );
    restPages.forEach((r) => {
      if (Array.isArray(r?.data)) items.push(...r.data);
    });
  }
  return items;
}

/** Fetch all sales challan pages so Excel export and SKU lookup never truncate at page 1. */
async function fetchAllSalesChallansForExcel(): Promise<any[]> {
  const limit = 500;
  const firstRes = await challanService.getChallans({ page: 1, limit } as any);
  const items: any[] = Array.isArray(firstRes?.data) ? [...firstRes.data] : [];
  const total = Number(firstRes?.meta?.total || items.length);
  const totalPages = Math.ceil(total / limit);
  if (totalPages > 1) {
    const restPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        challanService.getChallans({ page: i + 2, limit } as any).catch(() => ({ data: [] }))
      )
    );
    restPages.forEach((r) => {
      if (Array.isArray(r?.data)) items.push(...r.data);
    });
  }
  return items;
}

/** Run async tasks concurrently with a bounded pool size for fast batch updates. */
async function runConcurrent<T>(tasks: Array<() => Promise<T>>, concurrency = 10): Promise<void> {
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, async () => {
    while (idx < tasks.length) {
      const current = idx++;
      await tasks[current]();
    }
  });
  await Promise.all(workers);
}

/** Helper to format Excel Header Row matching OrderOS dark/gold theme */
function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A0E1A" } };
  row.alignment = { vertical: "middle", horizontal: "center" };
  row.height = 28;
}

/** Ensure Excel gridlines are visible and every row/column has clean separating cell borders. */
function applyWorksheetGridAndBorders(
  sheet: ExcelJS.Worksheet,
  freezeHeaderAndFirstCol = false
) {
  if (freezeHeaderAndFirstCol) {
    sheet.views = [{ state: "frozen", xSplit: 1, ySplit: 1, showGridLines: true }];
  } else if (Array.isArray(sheet.views) && sheet.views.length > 0) {
    sheet.views = sheet.views.map((v) => ({ ...v, showGridLines: true }));
  } else {
    sheet.views = [{ showGridLines: true }];
  }

  const colCount = Math.max(sheet.columnCount || 0, sheet.columns?.length || 0);
  if (colCount === 0 || sheet.rowCount === 0) return;

  const headerBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FF334155" } },
    left: { style: "thin", color: { argb: "FF334155" } },
    bottom: { style: "thin", color: { argb: "FF334155" } },
    right: { style: "thin", color: { argb: "FF334155" } },
  };
  const cellBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFD1D5DB" } },
    left: { style: "thin", color: { argb: "FFD1D5DB" } },
    bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
    right: { style: "thin", color: { argb: "FFD1D5DB" } },
  };

  for (let r = 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const border = r === 1 ? headerBorder : cellBorder;
    for (let c = 1; c <= colCount; c++) {
      row.getCell(c).border = border;
    }
  }
}

/**
 * Safely parse numeric values from Excel/CSV cells.
 * Strips currency symbols (₹, Rs, $, etc.), commas, percent signs, and whitespace.
 * Returns fallback or undefined if empty/invalid to prevent NaN from corrupting payloads.
 */
export function parseNumericValue(val: any, fallback?: number): number | undefined {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "number") return isNaN(val) ? fallback : val;
  const str = String(val)
    .replace(/[₹$€£,%\s]/g, "")
    .replace(/^(rs\.?|inr)\s*/i, "")
    .trim();
  if (
    !str ||
    str === "-" ||
    str === "--" ||
    str.toLowerCase() === "n/a" ||
    str.toLowerCase() === "null" ||
    str.toLowerCase() === "undefined"
  ) {
    return fallback;
  }
  const parsed = Number(str);
  return isNaN(parsed) ? fallback : parsed;
}

export function parseIntegerValue(val: any, fallback?: number): number | undefined {
  const num = parseNumericValue(val, fallback);
  return num !== undefined ? Math.round(num) : fallback;
}

export function parseBooleanValue(val: any, fallback = true): boolean {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "boolean") return val;
  const str = String(val).trim().toLowerCase();
  if (str === "yes" || str === "true" || str === "1" || str === "active" || str === "y") return true;
  if (str === "no" || str === "false" || str === "0" || str === "inactive" || str === "n") return false;
  return fallback;
}

/** Helper to check if a row contains any of the provided keys */
export function hasRowField(row: Record<string, any>, ...keys: string[]): boolean {
  return keys.some((k) => k in row);
}

/** Helper to extract a trimmed non-empty string value from row matching any key */
export function getRowVal(row: Record<string, any>, ...keys: string[]): string | undefined {
  for (const k of keys) {
    if (k in row && row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== "") {
      return String(row[k]).trim();
    }
  }
  return undefined;
}

/** Quote-aware CSV line tokenizer handling commas inside quotes and escaped quotes */
export function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/** Unified file parser for .xlsx, .xls, and .csv files returning normalized row objects */
export async function parseFileToRows(file: File): Promise<Record<string, any>[]> {
  const lowerName = file.name.toLowerCase();
  const isCsv = lowerName.endsWith(".csv");

  if (isCsv) {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];

    const rawHeaders = splitCsvLine(lines[0]);
    const headers = rawHeaders.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));

    const rows: Record<string, any>[] = [];
    for (let i = 1; i < lines.length; i++) {
      const vals = splitCsvLine(lines[i]);
      if (vals.every((v) => !v.trim())) continue;
      const obj: Record<string, any> = {};
      headers.forEach((h, idx) => {
        if (h) obj[h] = vals[idx] !== undefined ? vals[idx].trim() : "";
      });
      rows.push(obj);
    }
    return rows;
  }

  // Parse Excel (.xlsx, .xls) using ExcelJS, with SheetJS fallback for legacy .xls files
  const buffer = await file.arrayBuffer();
  const extractCellText = (cellVal: any): string => {
    if (cellVal === null || cellVal === undefined) return "";
    if (typeof cellVal !== "object") return String(cellVal).trim();
    if (Array.isArray(cellVal.richText)) {
      return cellVal.richText.map((rt: any) => String(rt?.text || "")).join("").trim();
    }
    if ("text" in cellVal) {
      return extractCellText(cellVal.text);
    }
    if ("result" in cellVal) {
      return extractCellText(cellVal.result);
    }
    return String(cellVal).trim();
  };

  if (lowerName.endsWith(".xls") && !lowerName.endsWith(".xlsx")) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(buffer, { type: "array", raw: false });
    const firstSheet = wb.SheetNames[0];
    const sheet = firstSheet ? wb.Sheets[firstSheet] : null;
    if (!sheet?.["!ref"]) return [];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: "" });
    if (aoa.length < 2) return [];
    const headers = (aoa[0] || []).map((h) => String(h ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, ""));
    const out: Record<string, any>[] = [];
    for (let i = 1; i < aoa.length; i++) {
      const vals = aoa[i] || [];
      const obj: Record<string, any> = {};
      let hasVal = false;
      headers.forEach((h, idx) => {
        if (!h) return;
        const v = String(vals[idx] ?? "").trim();
        if (v) hasVal = true;
        obj[h] = v;
      });
      if (hasVal) out.push(obj);
    }
    return out;
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet || worksheet.rowCount < 2) return [];

  let headerRowNumber = 1;
  let headers: string[] = [];

  for (let r = 1; r <= Math.min(worksheet.rowCount, 5); r++) {
    const row = worksheet.getRow(r);
    const candidateHeaders: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell) => {
      candidateHeaders.push(extractCellText(cell.value).toLowerCase().replace(/[^a-z0-9]/g, ""));
    });
    const hasMeaningful = candidateHeaders.some((h) =>
      h.includes("sku") ||
      h.includes("name") ||
      h.includes("code") ||
      h.includes("employee") ||
      h.includes("company") ||
      h.includes("ledger")
    );
    if (hasMeaningful) {
      headerRowNumber = r;
      headers = candidateHeaders;
      break;
    }
  }

  if (headers.length === 0) {
    const firstRow = worksheet.getRow(1);
    firstRow.eachCell({ includeEmpty: true }, (cell) => {
      headers.push(extractCellText(cell.value).toLowerCase().replace(/[^a-z0-9]/g, ""));
    });
  }

  const rows: Record<string, any>[] = [];
  for (let r = headerRowNumber + 1; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);
    const obj: Record<string, any> = {};
    let hasVal = false;
    headers.forEach((h, idx) => {
      if (!h) return;
      const cell = row.getCell(idx + 1);
      const textVal = extractCellText(cell.value);
      if (textVal) hasVal = true;
      obj[h] = textVal;
    });
    if (hasVal) rows.push(obj);
  }

  return rows;
}

/**
 * Download a Blank Template for the given profile
 */
export async function handleDownloadBlankTemplate(profile: ProfileKey) {
  try {
    const today = new Date().toISOString().split("T")[0];

    switch (profile) {
      case "product": {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Products");

        let dd: any = null;
        let whItems: any[] = [];
        try {
          const [dropdownRes, warehousesRes] = await Promise.allSettled([
            productService.getDropdownOptions(),
            warehouseService.getAll(),
          ]);
          if (dropdownRes.status === "fulfilled") dd = dropdownRes.value?.data || null;
          if (warehousesRes.status === "fulfilled") {
            whItems = (Array.isArray(warehousesRes.value?.data) ? warehousesRes.value.data : []).filter(
              (w: any) => w.isActive !== false
            );
          }
        } catch (_) { }

        const defaultFormCats = formProductCategoryOptions
          .filter((opt) => opt.value !== "other")
          .map((opt) => ({ label: opt.label, value: opt.value }));
        const categoryOpts = buildMergedOptions(
          "category",
          defaultFormCats,
          dd?.savedOptions,
          dd?.distinctFromProducts?.categories
        );

        const defaultFormSubCatsMap = new Map<string, { label: string; value: string }>();
        Object.values(SUBCATEGORY_BY_CATEGORY)
          .flat()
          .forEach((opt) => {
            if (opt.value && opt.value !== "other" && !defaultFormSubCatsMap.has(opt.value.toLowerCase())) {
              defaultFormSubCatsMap.set(opt.value.toLowerCase(), { label: opt.label, value: opt.value });
            }
          });
        const subCategoryOpts = buildMergedOptions(
          ["subcategory", "productsubcategory"],
          Array.from(defaultFormSubCatsMap.values()),
          dd?.savedOptions,
          dd?.distinctFromProducts?.subCategories
        );

        const sampleCategory =
          dd?.distinctFromProducts?.categories?.[0] ||
          categoryOpts[0]?.value ||
          "Clothing & Apparel";
        const catSubOpts = getSubCategoryOptionsForCategory(sampleCategory).filter(
          (opt) => opt.value !== "other"
        );
        const sampleSubCategory =
          dd?.distinctFromProducts?.subCategories?.[0] ||
          catSubOpts[0]?.value ||
          subCategoryOpts[0]?.value ||
          "Shirt";
        const sampleWarehouse =
          whItems.find((w: any) => w.isDefault)?.warehouseName ||
          whItems[0]?.warehouseName ||
          "Main Warehouse";

        sheet.columns = [
          { header: "SKU*", key: "productSku", width: 25 },
          { header: "Variant SKU*", key: "sku", width: 25 },
          { header: "Master SKU*", key: "masterSku", width: 25 },
          { header: "Product Name*", key: "productName", width: 30 },
          { header: "Marketplace", key: "marketplace", width: 18 },
          { header: "Category*", key: "category", width: 22 },
          { header: "Sub Category", key: "subCategory", width: 22 },
          { header: "Brand Name", key: "brand", width: 20 },
          { header: "Reference Party", key: "referenceParty", width: 20 },
          { header: "Unit", key: "unit", width: 12 },
          { header: "Color", key: "color", width: 15 },
          { header: "Size", key: "size", width: 12 },
          { header: "Gender", key: "gender", width: 15 },
          { header: "HSN Code", key: "hsnCode", width: 18 },
          { header: "GST %", key: "gstRate", width: 12 },
          { header: "Description", key: "description", width: 28 },
          { header: "Cost", key: "cost", width: 15 },
          { header: "Dealer Rate", key: "dealerRate", width: 15 },
          { header: "Retail Rate", key: "retailRate", width: 15 },
          { header: "MRP*", key: "mrp", width: 15 },
          { header: "Warehouse", key: "warehouse", width: 22 },
          { header: "Opening Stock", key: "openingStock", width: 16 },
          { header: "Minimum Stock", key: "minimumStock", width: 16 },
          { header: "Re-Order Level Stock", key: "reorderLevelStock", width: 20 },
          { header: "Product Points", key: "productPoints", width: 16 },
          { header: "Is Paired", key: "isPaired", width: 12 },
          { header: "Availability", key: "availability", width: 15 },
          { header: "Rack Address", key: "rackAddress", width: 20 },
          { header: "ASIN", key: "asin", width: 18 },
          { header: "FSN Code", key: "fsnCode", width: 18 },
          { header: "Myntra SKU", key: "myntraSku", width: 18 },
          { header: "Active", key: "active", width: 12 },
        ];
        styleHeaderRow(sheet.getRow(1));

        const r1 = sheet.addRow({
          productSku: "SHIRT-SLM-BLU",
          sku: "SHIRT-SLM-BLU-M",
          masterSku: "SHIRT-SLM-BLU",
          productName: "Men Slim Fit Cotton Shirt",
          marketplace: "All",
          category: sampleCategory,
          subCategory: sampleSubCategory,
          brand: "OrderOS Brand",
          referenceParty: "",
          unit: "Pcs",
          color: "Blue",
          size: "M",
          gender: "Men",
          hsnCode: "620520",
          gstRate: 5,
          description: "100% Pure Cotton Slim Fit Shirt",
          cost: 350,
          dealerRate: 550,
          retailRate: 799,
          mrp: 1299,
          warehouse: sampleWarehouse,
          openingStock: 100,
          minimumStock: 10,
          reorderLevelStock: 25,
          productPoints: 1,
          isPaired: "No",
          availability: "Public",
          rackAddress: "RACK-A1-01",
          asin: "",
          fsnCode: "",
          myntraSku: "",
          active: "Yes",
        });
        r1.height = 22;

        // Add hidden DropdownOptions sheet for Category, Sub Category, Warehouse & Color Excel dropdowns
        const catValues = categoryOpts.map((c) => c.value).filter(Boolean);
        const subCatValues = subCategoryOpts.map((sc) => sc.value).filter(Boolean);
        const whValues = whItems.map((w: any) => w.warehouseName).filter(Boolean);
        const colorOpts = buildMergedOptions(
          ["color", "colour"],
          defaultColorPresets.map((c) => ({ label: c.name, value: c.name })),
          dd?.savedOptions,
          dd?.distinctFromProducts?.colors
        );
        const isHexColor = (val: string) => /^#[0-9A-Fa-f]{3,8}$/.test(val.trim());
        const colorValues = Array.from(
          new Set(
            colorOpts
              .map((c) => {
                const v = String(c.value || "").trim();
                const l = String(c.label || "").trim();
                if (v && !isHexColor(v)) return v;
                if (l && !isHexColor(l)) return l;
                return "";
              })
              .filter(Boolean)
          )
        ).sort((a, b) => a.localeCompare(b));

        if (catValues.length > 0 || subCatValues.length > 0 || whValues.length > 0 || colorValues.length > 0) {
          const refSheet = workbook.addWorksheet("DropdownOptions", { state: "hidden" });
          const maxLen = Math.max(catValues.length, subCatValues.length, whValues.length, colorValues.length);
          for (let i = 0; i < maxLen; i++) {
            refSheet.getRow(i + 1).values = [
              catValues[i] ?? null,
              subCatValues[i] ?? null,
              whValues[i] ?? null,
              colorValues[i] ?? null,
            ];
          }
          for (let rowIdx = 2; rowIdx <= 200; rowIdx++) {
            if (catValues.length > 0) {
              sheet.getCell(rowIdx, 6).dataValidation = {
                type: "list",
                allowBlank: true,
                formulae: [`DropdownOptions!$A$1:$A$${catValues.length}`],
              };
            }
            if (subCatValues.length > 0) {
              sheet.getCell(rowIdx, 7).dataValidation = {
                type: "list",
                allowBlank: true,
                formulae: [`DropdownOptions!$B$1:$B$${subCatValues.length}`],
              };
            }
            if (colorValues.length > 0) {
              sheet.getCell(rowIdx, 11).dataValidation = {
                type: "list",
                allowBlank: true,
                showErrorMessage: false,
                errorStyle: "information",
                formulae: [`DropdownOptions!$D$1:$D$${colorValues.length}`],
              };
            }
            if (whValues.length > 0) {
              sheet.getCell(rowIdx, 21).dataValidation = {
                type: "list",
                allowBlank: true,
                formulae: [`DropdownOptions!$C$1:$C$${whValues.length}`],
              };
            }
          }
        }

        applyWorksheetGridAndBorders(sheet);
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
          new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
          `Product_Blank_Template_${today}.xlsx`
        );
        toast.success("Product template downloaded successfully!");
        break;
      }

      case "material": {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Materials");
        sheet.columns = [
          { header: "Material SKU*", key: "sku", width: 25 },
          { header: "Master SKU*", key: "masterSku", width: 25 },
          { header: "Material Name*", key: "materialName", width: 30 },
          { header: "Category*", key: "category", width: 20 },
          { header: "Sub Category", key: "subCategory", width: 20 },
          { header: "Brand", key: "brand", width: 20 },
          { header: "Unit", key: "unit", width: 12 },
          { header: "Width", key: "width", width: 12 },
          { header: "GSM", key: "gsm", width: 12 },
          { header: "HSN Code", key: "hsnCode", width: 18 },
          { header: "GST %", key: "gstRate", width: 12 },
          { header: "Material Cost", key: "materialCost", width: 15 },
          { header: "Sales Rate", key: "salesRate", width: 15 },
          { header: "Opening Stock", key: "openingStock", width: 16 },
          { header: "Opening Rate", key: "openingRate", width: 16 },
          { header: "Rack Address", key: "rackAddress", width: 20 },
        ];
        styleHeaderRow(sheet.getRow(1));

        const r1 = sheet.addRow({
          sku: "FAB-COT-WHT-01",
          masterSku: "FAB-COT-WHT",
          materialName: "Pure Cotton 60s White Fabric",
          category: "Fabric",
          subCategory: "Cotton",
          brand: "Raymond",
          unit: "Mtr",
          width: 58,
          gsm: 140,
          hsnCode: "520811",
          gstRate: 5,
          materialCost: 120,
          salesRate: 180,
          openingStock: 500,
          openingRate: 120,
          rackAddress: "MAT-RACK-01",
        });
        r1.height = 22;

        applyWorksheetGridAndBorders(sheet);
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
          new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
          `Material_Blank_Template_${today}.xlsx`
        );
        toast.success("Material template downloaded successfully!");
        break;
      }

      case "ledger": {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Ledgers");
        sheet.columns = BLANK_LEDGER_HEADERS.map((header) => ({
          header,
          key: header.toLowerCase().replace(/[^a-z0-9]/g, "_"),
          width: Math.max(header.length + 6, 18),
        }));
        styleHeaderRow(sheet.getRow(1));

        applyWorksheetGridAndBorders(sheet);
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
          new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
          `Ledger_Book_Blank_Template_${today}.xlsx`
        );
        toast.success("Ledger Book template downloaded successfully!");
        break;
      }

      case "salaried": {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Attendance");
        sheet.columns = BLANK_ATTENDANCE_HEADERS.map((header) => ({
          header,
          key: header.toLowerCase().replace(/[^a-z0-9]/g, "_"),
          width: Math.max(header.length + 6, 18),
        }));
        styleHeaderRow(sheet.getRow(1));

        const now = new Date();
        const monthNames = [
          "January", "February", "March", "April", "May", "June",
          "July", "August", "September", "October", "November", "December",
        ];
        const year = now.getFullYear();
        const monthIdx = now.getMonth();
        const startFyYear = monthIdx >= 3 ? year : year - 1;
        const pad = (n: number) => String(n).padStart(2, "0");
        const r1 = sheet.addRow([
          "EP-01",
          "Ramesh Ramjibhai Bhatiya",
          `${monthNames[monthIdx]} ${year}`,
          `01-${pad(monthIdx + 1)}-${year} - 15-${pad(monthIdx + 1)}-${year}`,
          0,
          0,
          `${startFyYear}-${startFyYear + 1}`,
        ]);
        r1.height = 22;

        applyWorksheetGridAndBorders(sheet);
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
          new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
          `Salaried_Blank_Template_${today}.xlsx`
        );
        toast.success("Attendance template downloaded successfully!");
        break;
      }

      case "company": {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Companies");
        sheet.columns = [
          { header: "Company Code*", key: "companyCode", width: 18 },
          { header: "Company Name*", key: "companyName", width: 30 },
          { header: "Owner Name*", key: "ownerName", width: 25 },
          { header: "GST Number*", key: "gstNumber", width: 20 },
          { header: "PAN Number", key: "panNumber", width: 18 },
          { header: "Email", key: "email", width: 25 },
          { header: "Phone", key: "phone", width: 18 },
          { header: "Address Line 1", key: "addressLine1", width: 30 },
          { header: "City", key: "city", width: 18 },
          { header: "State", key: "state", width: 18 },
          { header: "Pincode", key: "pincode", width: 14 },
          { header: "Bank Name", key: "bankName", width: 22 },
          { header: "Account Number", key: "accountNumber", width: 22 },
          { header: "IFSC Code", key: "ifscCode", width: 16 },
        ];
        styleHeaderRow(sheet.getRow(1));

        const r1 = sheet.addRow({
          companyCode: "CMP-001",
          companyName: "Acme Enterprises Pvt Ltd",
          ownerName: "Rajesh Kumar",
          gstNumber: "24AAACA1234A1Z5",
          panNumber: "AAACA1234A",
          email: "contact@acme.com",
          phone: "9876543210",
          addressLine1: "Plot 12, GIDC Estate",
          city: "Ahmedabad",
          state: "Gujarat",
          pincode: "380001",
          bankName: "HDFC Bank",
          accountNumber: "50200012345678",
          ifscCode: "HDFC0000123",
        });
        r1.height = 22;

        applyWorksheetGridAndBorders(sheet);
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
          new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
          `Company_Blank_Template_${today}.xlsx`
        );
        toast.success("Company template downloaded successfully!");
        break;
      }

      case "employee": {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Employees");
        sheet.columns = [
          { header: "Employee ID*", key: "employeeId", width: 18 },
          { header: "Machine Code", key: "machineCode", width: 18 },
          { header: "Full Name*", key: "fullName", width: 25 },
          { header: "Gender", key: "gender", width: 12 },
          { header: "Department", key: "department", width: 20 },
          { header: "Designation", key: "designation", width: 20 },
          { header: "Mobile No*", key: "mobileNumber", width: 18 },
          { header: "Email", key: "email", width: 25 },
          { header: "Aadhar No", key: "aadharCardNumber", width: 20 },
          { header: "PAN No", key: "panCardNumber", width: 18 },
          { header: "Bank Name", key: "bankName", width: 22 },
          { header: "Account Number", key: "bankAccountNumber", width: 22 },
          { header: "IFSC Code", key: "ifscCode", width: 16 },
        ];
        styleHeaderRow(sheet.getRow(1));

        const r1 = sheet.addRow({
          employeeId: "EMP-001",
          machineCode: "MC-101",
          fullName: "Suresh Sharma",
          gender: "Male",
          department: "Production",
          designation: "Operator",
          mobileNumber: "9898001122",
          email: "suresh@company.com",
          aadharCardNumber: "123456789012",
          panCardNumber: "ABCDE1234F",
          bankName: "State Bank of India",
          bankAccountNumber: "20123456789",
          ifscCode: "SBIN0001234",
        });
        r1.height = 22;

        applyWorksheetGridAndBorders(sheet);
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
          new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
          `Employee_Blank_Template_${today}.xlsx`
        );
        toast.success("Employee template downloaded successfully!");
        break;
      }

      case "productAnalytics": {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Product Analytics");
        sheet.columns = [
          { header: "Operator Name", key: "operatorName", width: 24 },
          { header: "Day", key: "day", width: 18 },
          { header: "Seller SKU", key: "sku", width: 26 },
          { header: "Amazon Product URL", key: "url", width: 52 },
        ];
        styleHeaderRow(sheet.getRow(1));

        const r1 = sheet.addRow({
          operatorName: "Rahul Sharma",
          day: "Sunday",
          sku: "TS-BLK-M",
          url: "https://www.amazon.in/dp/B0DK9HFD2S",
        });
        r1.height = 22;

        applyWorksheetGridAndBorders(sheet);
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
          new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
          `Product_Analytics_Blank_Template_${today}.xlsx`
        );
        toast.success("Product Analytics template downloaded successfully!");
        break;
      }

      case "purchaseChallan": {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Purchase Challans");
        sheet.columns = [
          { header: "Particulars [SKU]", key: "sku", width: 22 },
          { header: "Particulars [Name]", key: "name", width: 30 },
          { header: "Ord.Qty", key: "orderedQty", width: 14 },
          { header: "Rec.Qty", key: "receivedQty", width: 14 },
          { header: "Rate", key: "rate", width: 14 },
          { header: "PO No", key: "poNo", width: 18 },
          { header: "Challan No", key: "challanNo", width: 18 },
          { header: "Rec.Date", key: "recDate", width: 16 },
          { header: "Remarks", key: "remarks", width: 25 },
        ];
        styleHeaderRow(sheet.getRow(1));

        const r1 = sheet.addRow({
          sku: "FAB-COT-WHT-01",
          name: "Pure Cotton 60s White Fabric",
          orderedQty: 100,
          receivedQty: 100,
          rate: 120,
          poNo: "PO-2026-001",
          challanNo: "PC-1001",
          recDate: today,
          remarks: "First delivery lot",
        });
        r1.height = 22;

        applyWorksheetGridAndBorders(sheet);
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
          new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
          `Purchase_Challan_Blank_Template_${today}.xlsx`
        );
        toast.success("Purchase Challan template downloaded successfully!");
        break;
      }

      case "salesChallan": {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Sales Challans");
        sheet.columns = [
          { header: "Particulars [SKU]", key: "sku", width: 22 },
          { header: "Particulars [Name]", key: "name", width: 30 },
          { header: "Quantity", key: "quantity", width: 14 },
          { header: "Rate", key: "rate", width: 14 },
          { header: "Dis.Date", key: "disDate", width: 16 },
          { header: "Sub C.N", key: "subCn", width: 16 },
          { header: "Remarks", key: "remarks", width: 25 },
        ];
        styleHeaderRow(sheet.getRow(1));

        const r1 = sheet.addRow({
          sku: "SHIRT-SLM-BLU-M",
          name: "Men Slim Fit Cotton Shirt",
          quantity: 50,
          rate: 799,
          disDate: today,
          subCn: "CN-1",
          remarks: "Dispatched via surface express",
        });
        r1.height = 22;

        applyWorksheetGridAndBorders(sheet);
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
          new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
          `Sales_Challan_Blank_Template_${today}.xlsx`
        );
        toast.success("Sales Challan template downloaded successfully!");
        break;
      }
    }
  } catch (err: any) {
    console.error(err);
    toast.error(err.message || "Failed to download blank template.");
  }
}

/**
 * Download Filtered Data for Update sections with custom selected fields
 */
export async function handleDownloadFilteredData({
  profile,
  sectionId,
  selectedFields,
  filters,
}: {
  profile: ProfileKey;
  sectionId: string;
  selectedFields: string[];
  filters: Record<string, string | string[]>;
}) {
  try {
    const isRackAddress = sectionId.includes("rack-address");
    if (!isRackAddress && selectedFields.length === 0) {
      toast.warning("Please select at least one field to export.");
      return;
    }

    const today = new Date().toISOString().split("T")[0];
    const workbook = new ExcelJS.Workbook();
    const sheetName = `${profile.charAt(0).toUpperCase() + profile.slice(1)}_Update`;
    const sheet = workbook.addWorksheet(sheetName);

    const isProductDetails = sectionId === "product-sku-details";
    const idCol = getUpdateIdColumn(profile, sectionId);
    const variantFilter =
      profile === "product" || profile === "material" ? filters.variantSku : undefined;
    const variantSkus = selectedSkus(variantFilter);
    let columns: Partial<ExcelJS.Column>[] = [];

    if (profile === "purchaseChallan") {
      const fixed = ["Challan No", "Particulars [SKU]"];
      const otherSelected = selectedFields.filter((f) => !fixed.includes(f));
      const orderedFields = [...fixed, ...otherSelected];
      columns = orderedFields.map((field) => ({
        header: field,
        key: field.toLowerCase().replace(/[^a-z0-9]/g, "_"),
        width: Math.max(field.length + 6, 18),
      }));
    } else if (profile === "salesChallan") {
      const fixed = ["Particulars [SKU]"];
      const otherSelected = selectedFields.filter((f) => !fixed.includes(f));
      const orderedFields = [...fixed, ...otherSelected];
      columns = orderedFields.map((field) => ({
        header: field,
        key: field.toLowerCase().replace(/[^a-z0-9]/g, "_"),
        width: Math.max(field.length + 6, 18),
      }));
    } else if (profile === "productAnalytics") {
      const fixed = ["Seller SKU"];
      const otherSelected = selectedFields.filter((f) => !fixed.includes(f));
      const orderedFields = [...fixed, ...otherSelected];
      columns = orderedFields.map((field) => ({
        header: field,
        key: field.toLowerCase().replace(/[^a-z0-9]/g, "_"),
        width: field === "Product URL" ? 48 : Math.max(field.length + 6, 20),
      }));
    } else if (isRackAddress) {
      columns = [
        idCol,
        { header: "Master SKU", key: "masterSku", width: 25 },
        ...(profile === "product" || profile === "material"
          ? [{ header: "Variant SKU", key: "variant_sku", width: 32 }]
          : []),
        { header: "Rack Address", key: "rackAddress", width: 22 },
      ];
    } else {
      columns = [idCol];
      selectedFields.forEach((field) => {
        if (isProductDetails && field.toLowerCase() === "sku") return;
        if (profile === "product" && field === "Variant SKU") {
          columns.push({ header: field, key: "variant_sku", width: 36 });
          return;
        }
        if (field.toLowerCase() === idCol.header.toLowerCase().replace("*", "")) return;
        columns.push({
          header: field,
          key: field.toLowerCase().replace(/[^a-z0-9]/g, "_"),
          width: Math.max(field.length + 6, 18),
        });
      });
    }

    const variantDetails = isProductDetails && selectedFields.includes("Variant SKU");
    const exportVariants = profile === "product" && (variantDetails ||
      (!isProductDetails && (Boolean(variantFilter?.length) || columns.some(col => col.key === "variant_sku"))));
    sheet.columns = columns as ExcelJS.Column[];
    styleHeaderRow(sheet.getRow(1));
    if (isProductDetails) {
      sheet.views = [{ state: "frozen", xSplit: 1, ySplit: 1, showGridLines: true }];
    }

    let rowCount = 0;
    try {
      if (profile === "product") {
        const res = await productService.getAll();
        let items: any[] = res?.data || [];

        // Category multi-select or single
        const selectedCategories = Array.isArray(filters.category)
          ? filters.category
          : typeof filters.category === "string" && filters.category !== "All"
            ? filters.category.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedCategories.length > 0 && !selectedCategories.includes("All")) {
          const catSet = new Set(selectedCategories.map((c) => c.toLowerCase()));
          items = items.filter((p: any) => catSet.has(String(p.category || "").toLowerCase()));
        }

        // Sub Category multi-select or single
        const selectedSubCategories = Array.isArray(filters.subCategory)
          ? filters.subCategory
          : typeof filters.subCategory === "string" && filters.subCategory !== "All"
            ? filters.subCategory.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedSubCategories.length > 0 && !selectedSubCategories.includes("All")) {
          const subCatSet = new Set(selectedSubCategories.map((sc) => sc.toLowerCase()));
          items = items.filter((p: any) => subCatSet.has(String(p.subCategory || "").toLowerCase()));
        }

        const masters = selectedSkus(filters.masterSku);
        if (masters.size) {
          items = items.filter((p) => masters.has(String(p.masterSku ?? "").trim()));
        }
        if (isProductDetails && !exportVariants && variantSkus.size) {
          items = items.filter(p => p.variants?.some((v: { variantSku: string }) =>
            variantSkus.has(String(v.variantSku ?? "").trim())
          ));
        }
        if (exportVariants) {
          items = items.flatMap((p) => {
            const variants = (p.variants ?? []).filter((v: { variantSku: string }) => {
              const sku = String(v.variantSku ?? "").trim();
              return sku && (!variantSkus.size || variantSkus.has(sku));
            });
            return variants.length ? [{ ...p, variants }] : [];
          });
        }

        // Warehouse multi-select or single + inventory mapping
        const selectedWarehouses = Array.isArray(filters.warehouse)
          ? filters.warehouse
          : typeof filters.warehouse === "string" && filters.warehouse !== "All"
            ? filters.warehouse.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        const hasWarehouseFilter =
          selectedWarehouses.length > 0 && !selectedWarehouses.includes("All");
        const needsWarehouseData =
          hasWarehouseFilter || columns.some((c) => c.key === "warehouse");

        // Keep inventory separate per variant when exporting specific SKUs.
        const productWarehouseMap = new Map<string, Map<string, number>>();
        if (needsWarehouseData) {
          try {
            const token =
              typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "";
            const invRes = await getInventories({}, token);
            const invItems = Array.isArray(invRes?.data) ? invRes.data : [];
            invItems.forEach((inv: any) => {
              const prodId = exportVariants ? inv?.productVariant?.id : inv?.productVariant?.product?.id;
              const whName = String(inv?.warehouse?.warehouseName || "").trim();
              if (!prodId || !whName) return;
              if (!productWarehouseMap.has(prodId)) {
                productWarehouseMap.set(prodId, new Map());
              }
              const whMap = productWarehouseMap.get(prodId)!;
              whMap.set(whName, (whMap.get(whName) || 0) + Number(inv?.availableStock || 0));
            });
          } catch (_) { }
        }

        if (hasWarehouseFilter && !exportVariants) {
          const whSet = new Set(selectedWarehouses.map((w) => w.toLowerCase()));
          items = items.filter((p: any) => {
            const whMap = productWarehouseMap.get(p.id);
            if (!whMap) return false;
            return Array.from(whMap.keys()).some((whName) => whSet.has(whName.toLowerCase()));
          });
        }

        const productIds = selectedSkus(filters.product);
        if (productIds.size) {
          items = items.filter(p => productIds.has(String(p.id || p.masterSku || p.sku || "").trim()));
        }
        const selectedStatuses = Array.isArray(filters.status)
          ? filters.status
          : typeof filters.status === "string" && filters.status !== "All"
            ? filters.status.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedStatuses.length > 0 && !selectedStatuses.includes("All")) {
          const statusSet = new Set(selectedStatuses.map((s) => String(s).toUpperCase()));
          items = items.filter((p: any) => statusSet.has(p.isActive === false ? "INACTIVE" : "ACTIVE"));
        }
        const appendProductRow = (p: any, variant?: any) => {
          const whMap = productWarehouseMap.get(exportVariants ? variant.id : p.id);
          if (hasWarehouseFilter && !whMap?.size) return;
          let warehouseDisplay = "";
          let openingStockDisplay = p.openingStock || 0;

          if (whMap && whMap.size > 0) {
            if (hasWarehouseFilter) {
              const whSet = new Set(selectedWarehouses.map((w) => w.toLowerCase()));
              const matchedEntries = Array.from(whMap.entries()).filter(([whName]) =>
                whSet.has(whName.toLowerCase())
              );
              if (!matchedEntries.length) return;
              warehouseDisplay = matchedEntries.map(([whName]) => whName).join(", ");
              openingStockDisplay = matchedEntries.reduce((sum, [, qty]) => sum + qty, 0);
            } else {
              warehouseDisplay = Array.from(whMap.keys()).join(", ");
            }
          }

          let variantColor = "";
          let variantSize = "";
          if (variant && Array.isArray(variant.attributes)) {
            for (const attr of variant.attributes) {
              const attrName = String(attr?.productAttribute?.attributeName || "").toLowerCase().trim();
              if (attrName === "color" || attrName === "colour") {
                variantColor = String(attr.attributeValue || "").trim();
              } else if (attrName === "size") {
                variantSize = String(attr.attributeValue || "").trim();
              }
            }
          }

          const variants: { generateBarcode?: string }[] = isProductDetails && !variant ? p.variants ?? [] : [];
          const barcodeValues = new Set(variants.map(v => v.generateBarcode || p.generateBarcode || "No"));
          const row = sheet.addRow({
            sku: p.sku || p.masterSku || "",
            variant_sku: variant?.variantSku ?? "",
            master_sku: p.masterSku || "",
            masterSku: p.masterSku || "",
            name: p.productName || "",
            marketplace: Array.isArray(p.marketplace) ? p.marketplace.join(", ") : p.marketplace || "All",
            category: p.category || "",
            sub_category: p.subCategory || "",
            unit: p.unit || "",
            color: variantDetails ? variantColor : (Array.isArray(p.colors) ? p.colors.join(", ") : ""),
            size_list: variantDetails ? variantSize : p.sizeList || "",
            gender: Array.isArray(p.gender) ? p.gender.join(", ") : p.gender || "",
            hsn_code: p.hsnCode || "",
            gst__: p.gstRate ?? 0,
            description: p.description || "",
            brand_name: p.brand || "",
            reference_party: p.referenceParty || "",
            active: (variant ?? p).isActive !== false ? "Yes" : "No",
            product_points: p.productPoints ?? 1,
            generate_barcode: barcodeValues.size > 1 ? "" : variant?.generateBarcode || variants[0]?.generateBarcode || p.generateBarcode || "No",
            is_paired: p.isPaired ? "Yes" : "No",
            availability: p.availability || "Public",
            asin: variant ? variant.asin ?? "" : p.asin ?? "",
            fsn_code: (variant ?? p).fsnCode ?? "",
            myntra_sku: (variant ?? p).myntraSku ?? "",
            warehouse: warehouseDisplay,
            opening_stock: openingStockDisplay,
            minimum_stock: p.minimumStock ?? 0,
            re_order_level_stock: p.reorderLevelStock ?? 0,
            cost: p.productCost ?? 0,
            dealer_rate: p.dealerRate ?? 0,
            retail_rate: p.retailRate ?? 0,
            mrp: p.mrp ?? 0,
            rack_address: variant?.rackAddress || p.rackAddress || "",
            rackAddress: variant?.rackAddress || p.rackAddress || "",
          });
          if (isProductDetails && selectedFields.includes("Generate Barcode")) {
            row.getCell("generate_barcode").dataValidation = {
              showInputMessage: true,
              prompt: variantDetails
                ? "Yes or No applies to this variant. Leave blank to keep its setting."
                : "Yes or No applies to the whole product and all variants. Leave blank to keep existing settings.",
              type: "list",
              formulae: ['"Yes,No"'],
              allowBlank: true,
              showErrorMessage: true,
              errorStyle: "stop",
              error: "Select Yes or No, or leave blank to keep the current setting.",
            };
          }
          row.height = 20;
          rowCount++;
        };

        items.forEach((p: any) => {
          if (exportVariants) {
            p.variants.forEach((v: any) => appendProductRow(p, v));
          } else {
            appendProductRow(p);
          }
        });
      } else if (profile === "material") {
        const res = await materialService.getAll();
        let items: any[] = res?.data || [];

        // Category multi-select or single
        const selectedCategories = Array.isArray(filters.category)
          ? filters.category
          : typeof filters.category === "string" && filters.category !== "All"
            ? filters.category.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedCategories.length > 0 && !selectedCategories.includes("All")) {
          const catSet = new Set(selectedCategories.map((c) => c.toLowerCase()));
          items = items.filter((m: any) => catSet.has(String(m.category || "").toLowerCase()));
        }

        // Master SKU multi-select or single
        const selectedMasterSkus = Array.isArray(filters.masterSku)
          ? filters.masterSku
          : typeof filters.masterSku === "string" && filters.masterSku !== "All"
            ? filters.masterSku.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedMasterSkus.length > 0 && !selectedMasterSkus.includes("All")) {
          const masterSet = new Set(selectedMasterSkus.map((m) => m.toLowerCase()));
          items = items.filter((m: any) => masterSet.has(String(m.masterSku || "").toLowerCase()));
        }

        // Material multi-select or single
        const selectedMaterials = Array.isArray(filters.material)
          ? filters.material
          : typeof filters.material === "string" && filters.material !== "All"
            ? filters.material.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedMaterials.length > 0 && !selectedMaterials.includes("All")) {
          const matSet = new Set(selectedMaterials.map((v) => String(v).toLowerCase()));
          const wantActive = matSet.has("active");
          const wantInactive = matSet.has("inactive");
          items = items.filter((m: any) =>
            (wantActive && m.isActive !== false) ||
            (wantInactive && m.isActive === false) ||
            matSet.has(String(m.masterSku || "").toLowerCase()) ||
            matSet.has(String(m.sku || "").toLowerCase()) ||
            matSet.has(String(m.materialName || "").toLowerCase()) ||
            matSet.has(String(m.id || "").toLowerCase())
          );
        }
        const selectedStatuses = Array.isArray(filters.status)
          ? filters.status
          : typeof filters.status === "string" && filters.status !== "All"
            ? filters.status.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedStatuses.length > 0 && !selectedStatuses.includes("All")) {
          const statusSet = new Set(selectedStatuses.map((s) => String(s).toUpperCase()));
          items = items.filter((m: any) => statusSet.has(m.isActive === false ? "INACTIVE" : "ACTIVE"));
        }
        const exportMaterialVariants =
          isRackAddress || Boolean(variantFilter?.length);

        const appendMaterialRow = (m: any, variant?: any) => {
          const row = sheet.addRow({
            sku: m.sku || m.masterSku || m.id || "",
            variant_sku: variant?.variantSku ?? "",
            master_sku: m.masterSku || "",
            masterSku: m.masterSku || "",
            material_name: m.materialName || "",
            category: m.category || "",
            sub_category: m.subCategory || "",
            manufacturing_group: m.manufacturingGroup || "",
            unit: m.unit || "",
            size_list: Array.isArray(m.sizes) ? m.sizes.join(", ") : m.sizeList || "",
            gender: m.gender || "",
            hsn_code: m.hsnCode || "",
            gst__: m.gstRate ?? 0,
            brand_name: m.brand || "",
            active: (variant ?? m).isActive !== false ? "Yes" : "No",
            minimum_stock: m.minimumStock ?? 0,
            material_points: m.materialPoints ?? 0,
            is_paired: m.isPaired ? "Yes" : "No",
            availability: m.availability || "",
            cost_applying_mode: m.costApplyingMode || "",
            for_use: m.forUse || "",
            ledger_group: m.ledgerGroup || "",
            material_cost: m.materialCost ?? 0,
            sales_rate: m.salesRate ?? 0,
            dealer_rate: m.dealerRate ?? 0,
            retail_rate: m.retailRate ?? 0,
            mrp: m.mrp ?? 0,
            re_order_level_stock: m.reorderLevelStock ?? 0,
            less__: m.less ?? m.lessPercent ?? 0,
            opening_stock: m.openingStock ?? 0,
            opening_rate: m.openingRate ?? m.materialCost ?? 0,
            rack_address: variant?.rackAddress || m.rackAddress || "",
            rackAddress: variant?.rackAddress || m.rackAddress || "",
          });
          row.height = 20;
          rowCount++;
        };

        items.forEach((m: any) => {
          if (exportMaterialVariants) {
            const variants = (m.variants ?? []).filter((v: { variantSku?: string }) => {
              const sku = String(v.variantSku ?? "").trim();
              return sku && (!variantSkus.size || variantSkus.has(sku));
            });
            if (variants.length > 0) {
              variants.forEach((v: any) => appendMaterialRow(m, v));
            } else if (!variantSkus.size) {
              appendMaterialRow(m);
            }
          } else {
            appendMaterialRow(m);
          }
        });
      } else if (profile === "company") {
        const res = await companyService.getCompanies({ pageSize: 500 });
        let items: any[] = res?.data || [];
        const selectedCompanies = Array.isArray(filters.company)
          ? filters.company
          : typeof filters.company === "string" && filters.company !== "All"
            ? filters.company.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedCompanies.length > 0 && !selectedCompanies.includes("All")) {
          const companySet = new Set(selectedCompanies.map((c) => String(c).toLowerCase()));
          items = items.filter((c: any) =>
            companySet.has(String(c.companyCode || "").toLowerCase()) ||
            companySet.has(String(c.companyName || "").toLowerCase()) ||
            companySet.has(String(c.id || "").toLowerCase())
          );
        }
        const selectedStates = Array.isArray(filters.state)
          ? filters.state
          : typeof filters.state === "string" && filters.state !== "All"
            ? filters.state.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedStates.length > 0 && !selectedStates.includes("All")) {
          const stateSet = new Set(selectedStates.map((s) => String(s).toLowerCase()));
          items = items.filter((c: any) => stateSet.has(String(c.state || "").toLowerCase()));
        }
        const selectedStatuses = Array.isArray(filters.status)
          ? filters.status
          : typeof filters.status === "string" && filters.status !== "All"
            ? filters.status.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedStatuses.length > 0 && !selectedStatuses.includes("All")) {
          const statusSet = new Set(selectedStatuses.map((s) => String(s).toUpperCase()));
          items = items.filter((c: any) => {
            const st = String(c.status || (c.isActive === false ? "INACTIVE" : "ACTIVE")).toUpperCase();
            return statusSet.has(st);
          });
        }
        items.forEach((c: any) => {
          const row = sheet.addRow({
            companyCode: c.companyCode || c.abbreviation || c.id || "",
            company_name: c.companyName || "",
            owner_name: c.ownerName || "",
            gstin: c.gstNumber || "",
            pan_number: c.panNumber || "",
            email: c.email || "",
            phone: c.phone || "",
            legal_name: c.legalName || "",
            brand_name: c.brandName || "",
            business_type: c.businessType || "",
            website: c.website || "",
            status: c.status || (c.isActive === false ? "INACTIVE" : "ACTIVE"),
            address_line_1: c.addressLine1 || c.billingAddress1 || "",
            address_line_2: c.addressLine2 || c.billingAddress2 || "",
            city: c.city || c.billingCity || "",
            state: c.state || c.billingState || "",
            state_code: c.stateCode || "",
            pincode: c.pincode || c.billingPincode || "",
            billing_address: c.billingAddress1 || c.addressLine1 || "",
            shipping_address:
              c.shippingAddress1 ||
              (c.shippingSameAsBilling !== false ? (c.billingAddress1 || c.addressLine1 || "") : ""),
            bank_name: c.bankName || "",
            account_number: c.accountNumber || "",
            ifsc_code: c.ifscCode || "",
            branch_name: c.branchName || "",
            account_type: c.accountType || "",
            upi_id: c.upiId || "",
            tax_invoice_prefix: c.taxInvoicePrefix || "",
            retail_invoice_prefix: c.retailInvoicePrefix || "",
          });
          row.height = 20;
          rowCount++;
        });
      } else if (profile === "employee") {
        let items: any[] = await fetchAllEmployeesForExcel();
        const selectedDepts = Array.isArray(filters.department)
          ? filters.department
          : typeof filters.department === "string" && filters.department !== "All"
            ? filters.department.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedDepts.length > 0 && !selectedDepts.includes("All")) {
          const deptSet = new Set(selectedDepts.map((d) => String(d).toLowerCase()));
          items = items.filter((e: any) => deptSet.has(String(e.department || "").toLowerCase()));
        }
        const selectedEmployees = Array.isArray(filters.employee)
          ? filters.employee
          : typeof filters.employee === "string" && filters.employee !== "All"
            ? filters.employee.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedEmployees.length > 0 && !selectedEmployees.includes("All")) {
          const empSet = new Set(selectedEmployees.map((v) => String(v).toLowerCase()));
          items = items.filter((e: any) =>
            empSet.has(String(e.employeeId || "").toLowerCase()) ||
            empSet.has(String(e.fullName || "").toLowerCase()) ||
            empSet.has(String(e.id || "").toLowerCase())
          );
        }
        const selectedStatuses = Array.isArray(filters.status)
          ? filters.status
          : typeof filters.status === "string" && filters.status !== "All"
            ? filters.status.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedStatuses.length > 0 && !selectedStatuses.includes("All")) {
          const statusSet = new Set(selectedStatuses.map((s) => String(s).toUpperCase()));
          items = items.filter((e: any) => {
            const st = e.isActive === false ? "INACTIVE" : "ACTIVE";
            return statusSet.has(st);
          });
        }
        items.forEach((e: any) => {
          const row = sheet.addRow({
            employeeId: e.employeeId || e.id || "",
            machine_code: e.machineCode || "",
            full_name: e.fullName || "",
            father_name: e.fatherName || "",
            mother_name: e.motherName || "",
            gender: e.gender || "",
            date_of_birth: e.dob ? String(e.dob).split("T")[0] : "",
            marital_status: e.maritalStatus || "",
            department: e.department || "",
            designation: e.designation || "",
            active_status: e.isActive === false ? "INACTIVE" : "ACTIVE",
            mobile_no: e.contactNo || "",
            emergency_contact: e.emergencyContact || "",
            personal_email: e.email || "",
            present_address: e.addressLine1 || "",
            permanent_address: e.addressLine2 || "",
            aadhar_no: e.aadhaarNo || e.aadharNo || "",
            pan_no: e.panNo || "",
            uan___pf_no: e.uanNo || e.pfNo || "",
            esic_no: e.esicNo || "",
            bank_name: e.bankName || "",
            account_number: e.accountNumber || "",
            account_holder_name: e.accountHolderName || "",
            ifsc_code: e.ifscCode || "",
            branch_name: e.branchName || "",
          });
          row.height = 20;
          rowCount++;
        });
      } else if (profile === "ledger") {
        const res = await ledgerService.getLedgers({ pageSize: 500 });
        let items: any[] = res?.data || [];
        const selectedHeads = Array.isArray(filters.accountHead)
          ? filters.accountHead
          : typeof filters.accountHead === "string" && filters.accountHead !== "All"
            ? filters.accountHead.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedHeads.length > 0 && !selectedHeads.includes("All")) {
          const headSet = new Set(selectedHeads.map((h) => String(h).toLowerCase()));
          items = items.filter((l: any) => headSet.has(String(l.accountHead || "").toLowerCase()));
        }
        const selectedStatuses = Array.isArray(filters.status)
          ? filters.status
          : typeof filters.status === "string" && filters.status !== "All"
            ? filters.status.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedStatuses.length > 0 && !selectedStatuses.includes("All")) {
          const statusSet = new Set(selectedStatuses.map((s) => String(s).toUpperCase()));
          items = items.filter((l: any) => {
            const st = l.isActive === false ? "INACTIVE" : "ACTIVE";
            return statusSet.has(st);
          });
        }
        items.forEach((l: any) => {
          const row = sheet.addRow({
            ledgerName: l.partyName || l.accountCode || l.id || "",
            alias: l.alias || l.accountCode || "",
            account_head: l.accountHead || "",
            email: l.email || "",
            contact_name: l.contactPerson || "",
            opening_balance: l.openingBalance ?? 0,
            credit_debit: l.balanceType || "Credit",
            credit_debit_limit: l.creditDebitLimit ?? l.creditLimit ?? 0,
            bill_due_days: l.billDueDays ?? 0,
            ref__name: l.refContactName || l.refName || "",
            gst_no: l.gstin || "",
            pan_number: l.pan || l.panNumber || "",
            msme_number: l.msmeNumber || "",
            legal_name: l.legalName || "",
            bank_name: l.bankName || "",
            account_no: l.accountNumber || "",
            holder_name: l.accountHolderName || "",
            branch_name: l.branchName || "",
            ifsc_code: l.ifsc || "",
            account_type: l.accountType || "",
            billing_address: l.billingAddress1 || l.addressLine1 || "",
            billing_city: l.billingCity || l.city || "",
            billing_state: l.billingState || l.state || "",
            billing_pincode: l.billingPincode || l.pincode || "",
            shipping_address:
              l.shippingAddress1 ||
              (l.shippingSameAsBilling !== false ? (l.billingAddress1 || l.addressLine1 || "") : ""),
            shipping_city: l.shippingCity || "",
            shipping_state: l.shippingState || "",
            shipping_pincode: l.shippingPincode || "",
          });
          row.height = 20;
          rowCount++;
        });
      } else if (profile === "salaried") {
        let items: any[] = await fetchAllSalariedEmployeesForExcel();
        const selectedDepts = Array.isArray(filters.department)
          ? filters.department
          : typeof filters.department === "string" && filters.department !== "All"
            ? filters.department.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedDepts.length > 0 && !selectedDepts.includes("All")) {
          const deptSet = new Set(selectedDepts.map((d) => String(d).toLowerCase()));
          items = items.filter((s: any) => deptSet.has(String(s.department || "").toLowerCase()));
        }
        const selectedEmployees = Array.isArray(filters.employee)
          ? filters.employee
          : typeof filters.employee === "string" && filters.employee !== "All"
            ? filters.employee.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedEmployees.length > 0 && !selectedEmployees.includes("All")) {
          const empSet = new Set(selectedEmployees.map((v) => String(v).toLowerCase()));
          items = items.filter((s: any) =>
            empSet.has(String(s.employeeId || "").toLowerCase()) ||
            empSet.has(String(s.fullName || s.employeeName || "").toLowerCase()) ||
            empSet.has(String(s.id || "").toLowerCase())
          );
        }
        const selectedMonths = Array.isArray(filters.month)
          ? filters.month
          : typeof filters.month === "string" && filters.month !== "All"
            ? filters.month.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        const specificMonths = selectedMonths.filter((m) => m && m !== "All");
        if (sectionId === "salaried-attendance-hours") {
          lastSelectedSalariedMonth = specificMonths.length === 1 ? specificMonths[0] : null;
        }
        const monthSet = new Set(
          specificMonths.flatMap((m) => {
            const lower = String(m).toLowerCase();
            const shortMonth = lower.split(" ")[0];
            return [lower, shortMonth];
          })
        );
        if (monthSet.size > 0) {
          items = items.filter((s: any) =>
            Array.isArray(s.absentRecords) &&
            s.absentRecords.some((rec: any) => {
              const rm = String(rec.monthName || "").toLowerCase();
              return monthSet.has(rm) || monthSet.has(rm.split(" ")[0]);
            })
          );
        }
        items.forEach((s: any) => {
          const matchingRecords =
            monthSet.size > 0 && Array.isArray(s.absentRecords)
              ? s.absentRecords.filter((rec: any) => {
                const rm = String(rec.monthName || "").toLowerCase();
                return monthSet.has(rm) || monthSet.has(rm.split(" ")[0]);
              })
              : Array.isArray(s.absentRecords)
                ? s.absentRecords
                : [];
          const absentHoursVal =
            matchingRecords.length > 0
              ? matchingRecords.reduce((sum: number, r: any) => sum + Number(r.absentHours ?? 0), 0)
              : s.absentHours ?? 0;
          const overtimeHoursVal =
            matchingRecords.length > 0
              ? matchingRecords.reduce((sum: number, r: any) => sum + Number(r.overtimeHours ?? 0), 0)
              : s.overtimeHours ?? 0;
          const row = sheet.addRow({
            employeeId: s.employeeId || s.id || "",
            basic_salary: s.basicSalary ?? 0,
            hra: s.hra ?? 0,
            conveyance_allowance: s.conveyanceAllowance ?? 0,
            special_allowance: s.specialAllowance ?? 0,
            medical_allowance: s.medicalAllowance ?? 0,
            pf_deduction: s.pfDeduction ?? 0,
            esi_deduction: s.esiDeduction ?? 0,
            professional_tax: s.professionalTax ?? 0,
            tds: s.tds ?? 0,
            absent_hours: absentHoursVal,
            overtime_hours: overtimeHoursVal,
            working_days: s.workingDays ?? 0,
            paid_leave_days: s.paidLeaveDays ?? 0,
            unpaid_leave_days: s.unpaidLeaveDays ?? 0,
            remarks: s.remarks || "",
          });
          row.height = 20;
          rowCount++;
        });
      } else if (profile === "productAnalytics") {
        const selectedDays = Array.isArray(filters.day)
          ? filters.day
          : typeof filters.day === "string" && filters.day !== "All"
            ? filters.day.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        const selectedOperators = Array.isArray(filters.operator)
          ? filters.operator
          : typeof filters.operator === "string" && filters.operator !== "All"
            ? filters.operator.split(",").map((s) => s.trim()).filter(Boolean)
            : [];

        const res = await fetchWithAuth(`${API_BASE_URL}/amazon-analytics`);
        if (!res.ok) {
          throw new Error("Failed to fetch Product Analytics data for export.");
        }
        const json = await res.json();
        let items: any[] = Array.isArray(json?.data) ? json.data : [];
        if (selectedDays.length > 0 && !selectedDays.includes("All")) {
          const daySet = new Set(selectedDays.map((d) => String(d).trim().toLowerCase()));
          items = items.filter((i: any) => daySet.has(String(i.day || "").trim().toLowerCase()));
        }
        if (selectedOperators.length > 0 && !selectedOperators.includes("All")) {
          const opSet = new Set(selectedOperators.map((o) => String(o).trim().toLowerCase()));
          items = items.filter((i: any) => opSet.has(String(i.operatorName || "").trim().toLowerCase()));
        }
        const selectedStatuses = Array.isArray(filters.status)
          ? filters.status
          : typeof filters.status === "string" && filters.status !== "All"
            ? filters.status.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedStatuses.length > 0 && !selectedStatuses.includes("All")) {
          const statusSet = new Set(selectedStatuses.map((s) => String(s).toUpperCase()));
          items = items.filter((i: any) => statusSet.has(i.isActive === false ? "INACTIVE" : "ACTIVE"));
        }
        items.forEach((item: any) => {
          const row = sheet.addRow({
            sku: item.sku || "",
            seller_sku: item.sku || "",
            operator_name: item.operatorName || "",
            day: item.day || "",
            product_url: item.url || "",
            amazon_product_url: item.url || "",
          });
          row.height = 20;
          rowCount++;
        });
      } else if (profile === "purchaseChallan") {
        let challans = await fetchAllPurchaseChallansForExcel();
        const selectedStatuses = Array.isArray(filters.status)
          ? filters.status
          : typeof filters.status === "string" && filters.status !== "All"
            ? filters.status.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedStatuses.length > 0 && !selectedStatuses.includes("All")) {
          const statusSet = new Set<string>();
          selectedStatuses.forEach((s) => {
            const lower = String(s).trim().toLowerCase();
            statusSet.add(lower);
            if (lower === "pending" || lower === "not invoiced") {
              statusSet.add("pending");
              statusSet.add("not invoiced");
            } else if (lower === "invoiced" || lower === "complete") {
              statusSet.add("invoiced");
              statusSet.add("complete");
            }
          });
          challans = challans.filter((ch: any) => {
            const st = String(
              ch.invoiceStatus || ch.status || (ch.isInvoiced ? "Invoiced" : "Not Invoiced")
            )
              .trim()
              .toLowerCase();
            return statusSet.has(st);
          });
        }
        challans.forEach((ch: any) => {
          (ch.items || []).forEach((item: any) => {
            const row = sheet.addRow({
              challanNo: ch.challanNo || "",
              challan_no: ch.challanNo || "",
              challanno: ch.challanNo || "",
              particulars__sku_: item.sku || "",
              particulars_sku: item.sku || "",
              sku: item.sku || "",
              particulars__name_: item.name || "",
              particulars_name: item.name || "",
              name: item.name || "",
              ord_qty: item.orderedQty ?? 0,
              ordered_qty: item.orderedQty ?? 0,
              rec_qty: item.receivedQty ?? 1,
              received_qty: item.receivedQty ?? 1,
              rate: item.rate ?? 0,
              po_no: item.poNo || "",
              pono: item.poNo || "",
              rec_date: item.receivedDate || (ch.challanDate ? String(ch.challanDate).split("T")[0] : ""),
              recdate: item.receivedDate || (ch.challanDate ? String(ch.challanDate).split("T")[0] : ""),
              remarks: item.remarks || ch.remarks || "",
            });
            row.height = 20;
            rowCount++;
          });
        });
      } else if (profile === "salesChallan") {
        let challans = await fetchAllSalesChallansForExcel();
        const selectedStatuses = Array.isArray(filters.status)
          ? filters.status
          : typeof filters.status === "string" && filters.status !== "All"
            ? filters.status.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        if (selectedStatuses.length > 0 && !selectedStatuses.includes("All")) {
          const statusSet = new Set<string>();
          selectedStatuses.forEach((s) => {
            const lower = String(s).trim().toLowerCase();
            statusSet.add(lower);
            if (lower === "pending" || lower === "not invoiced") {
              statusSet.add("pending");
              statusSet.add("not invoiced");
            } else if (lower === "invoiced" || lower === "complete") {
              statusSet.add("invoiced");
              statusSet.add("complete");
            }
          });
          challans = challans.filter((ch: any) => {
            const st = String(
              ch.invoiceStatus || ch.status || (ch.isInvoiced ? "Invoiced" : "Not Invoiced")
            )
              .trim()
              .toLowerCase();
            return statusSet.has(st);
          });
        }
        challans.forEach((ch: any) => {
          (ch.items || []).forEach((item: any) => {
            const row = sheet.addRow({
              challanNo: ch.challanNo || "",
              challan_no: ch.challanNo || "",
              challanno: ch.challanNo || "",
              particulars__sku_: item.sku || "",
              particulars_sku: item.sku || "",
              sku: item.sku || "",
              particulars__name_: item.name || "",
              particulars_name: item.name || "",
              name: item.name || "",
              quantity: item.quantity ?? 1,
              rate: item.rate ?? 0,
              challan_ref_no: ch.challanRefNo || "",
              challanrefno: ch.challanRefNo || "",
              dis_date: item.dispatchDate || (ch.challanDate ? String(ch.challanDate).split("T")[0] : ""),
              disdate: item.dispatchDate || (ch.challanDate ? String(ch.challanDate).split("T")[0] : ""),
              sub_c_n: item.subCn || "",
              sub_cn: item.subCn || "",
              subcn: item.subCn || "",
              remarks: item.remarks || "",
            });
            row.height = 20;
            rowCount++;
          });
        });
      }
    } catch (error) {
      if (
        isProductDetails ||
        profile === "productAnalytics" ||
        profile === "salesChallan" ||
        profile === "purchaseChallan"
      ) {
        throw error;
      }
      // Fallback if network or offline
    }

    if (rowCount === 0) {
      toast.warning("No matches found. Check the filters and try again.");
      return;
    }
    if (isProductDetails) {
      sheet.autoFilter = { from: "A1", to: { row: rowCount + 1, column: columns.length } };
    }
    if (rowCount === 0) {
      const sampleRow: Record<string, any> = {};
      columns.forEach((col) => {
        if (!col.key) return;
        if (col.key.includes("challan_no") || col.key === "challanno" || col.key === "challanNo") sampleRow[col.key] = "PC-1001";
        else if (col.key.includes("sku")) sampleRow[col.key] = "SAMPLE-SKU-01";
        else if (col.key.includes("name")) sampleRow[col.key] = "Pure Cotton White Fabric";
        else if (col.key.includes("qty") || col.key === "quantity") sampleRow[col.key] = 10;
        else if (col.key === "rate") sampleRow[col.key] = 100;
        else if (col.key.includes("date")) sampleRow[col.key] = today;
        else if (col.key === "seller_sku") sampleRow[col.key] = "SAMPLE-SKU-01";
        else sampleRow[col.key] = "-";
      });
      if (idCol?.key && !sampleRow[idCol.key]) {
        sampleRow[idCol.key] = "SAMPLE-01";
      }
      const r = sheet.addRow(sampleRow);
      r.height = 20;
    }

    applyWorksheetGridAndBorders(sheet, isProductDetails);
    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(
      new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      `${sheetName}_${today}.xlsx`
    );
    toast.success(`${profile.toUpperCase()} update sheet downloaded successfully!`);
  } catch (err: any) {
    console.error(err);
    toast.error(err.message || "Failed to download update sheet.");
  }
}

/**
 * Helper to create or update Products from parsed Excel / CSV rows.
 * Resiliently handles variant SKUs, master SKUs, colors, sizes, attributes, pricing and stock.
 */
export async function handleCreateOrUpdateProductsFromRows(
  rows: Record<string, any>[]
): Promise<{ importedCount: number; updatedCount: number; errors: string[] }> {
  if (rows.length === 0) {
    throw new Error("No data rows found in the uploaded product file.");
  }

  let existingProducts: any[] = [];
  let warehouses: any[] = [];
  try {
    const [prodRes, whRes] = await Promise.allSettled([
      productService.getAll(),
      warehouseService.getAll(),
    ]);
    if (prodRes.status === "fulfilled") existingProducts = prodRes.value?.data || [];
    if (whRes.status === "fulfilled") warehouses = whRes.value?.data || [];
  } catch (_) { }

  const resolveWarehouseStocks = (
    groupRows: Record<string, any>[],
    fallbackStock?: number
  ): Array<{ warehouseId: string; openingStock: number }> | undefined => {
    if (warehouses.length === 0) return undefined;
    const stockByWhId = new Map<string, number>();

    for (const r of groupRows) {
      const rawWh = String(r["warehouse"] ?? r["warehousename"] ?? r["godown"] ?? "").trim();
      if (!rawWh || rawWh === "-") continue;
      const rowHasStock = hasRowField(r, "openingstock", "stock", "qty");
      const rowStock = rowHasStock
        ? (parseIntegerValue(r["openingstock"] ?? r["stock"] ?? r["qty"], 0) ?? 0)
        : (fallbackStock ?? 0);

      const whTokens = rawWh.split(",").map((s) => s.trim()).filter(Boolean);
      for (const token of whTokens) {
        const tokenLower = token.toLowerCase();
        const matched = warehouses.find(
          (w) =>
            String(w.warehouseName || "").trim().toLowerCase() === tokenLower ||
            String(w.warehouseCode || "").trim().toLowerCase() === tokenLower ||
            String(w.id || "").trim().toLowerCase() === tokenLower
        );
        if (matched) {
          stockByWhId.set(matched.id, rowStock);
        }
      }
    }

    if (stockByWhId.size === 0) return undefined;
    return Array.from(stockByWhId.entries()).map(([warehouseId, openingStock]) => ({
      warehouseId,
      openingStock,
    }));
  };

  // Group rows by masterSku or product identifier
  const groupedProducts = new Map<string, Record<string, any>[]>();

  for (const row of rows) {
    const variantSku = String(row["variantsku"] || row["sku"] || "").trim();
    let masterSku = String(row["mastersku"] || "").trim();
    if (!masterSku && variantSku) {
      const lastDash = variantSku.lastIndexOf("-");
      masterSku = lastDash > 0 ? variantSku.slice(0, lastDash) : variantSku;
    }
    const groupKey = masterSku || variantSku || String(row["asin"] || row["myntrasku"] || row["fsncode"] || row["fsn"] || "").trim();
    if (!groupKey) continue;

    if (!groupedProducts.has(groupKey)) {
      groupedProducts.set(groupKey, []);
    }
    groupedProducts.get(groupKey)!.push(row);
  }

  let importedCount = 0;
  let updatedCount = 0;
  const errors: string[] = [];

  for (const [groupKey, groupRows] of groupedProducts.entries()) {
    try {
      const firstRow = groupRows[0];
      const masterSku = String(firstRow["mastersku"] || groupKey).trim();
      const variantSku = String(firstRow["variantsku"] || firstRow["sku"] || masterSku).trim();
      const rawName = firstRow["productname"] || firstRow["name"] || firstRow["itemname"];
      const productName = rawName ? String(rawName).trim() : "";

      // Collect all unique colors and sizes across the group rows
      const colors = Array.from(
        new Set(
          groupRows
            .map((r) => String(r["color"] || r["colour"] || "").trim())
            .filter(Boolean)
        )
      );

      const sizes = Array.from(
        new Set(
          groupRows
            .map((r) => String(r["size"] || "").trim())
            .filter(Boolean)
        )
      );

      const existing = existingProducts.find((p) =>
        p.masterSku?.toLowerCase() === masterSku.toLowerCase()
      );

      if (existing) {
        // UPDATE EXISTING: Preserve unmentioned fields
        const warehouseStocks = resolveWarehouseStocks(groupRows, existing.openingStock);
        const marketplaceVal = getRowVal(firstRow, "marketplace");
        const updatePayload: any = {
          productName: productName || existing.productName,
          masterSku: masterSku || existing.masterSku,
          marketplace: marketplaceVal
            ? marketplaceVal.split(",").map((s) => s.trim()).filter(Boolean)
            : existing.marketplace,
          category: getRowVal(firstRow, "category") ?? existing.category,
          subCategory: getRowVal(firstRow, "subcategory", "subcat") ?? existing.subCategory,
          brand: getRowVal(firstRow, "brand", "brandname") ?? existing.brand,
          referenceParty: getRowVal(firstRow, "referenceparty") ?? existing.referenceParty,
          unit: getRowVal(firstRow, "unit", "uom") ?? existing.unit,
          colors: colors.length > 0 ? colors : existing.colors,
          sizeList: sizes.length > 0 ? sizes.join(", ") : getRowVal(firstRow, "sizelist") ?? existing.sizeList,
          gender: getRowVal(firstRow, "gender") ?? existing.gender,
          hsnCode: getRowVal(firstRow, "hsncode", "hsn") ?? existing.hsnCode,
          gstRate: hasRowField(firstRow, "gstrate", "gst")
            ? parseNumericValue(firstRow["gstrate"] ?? firstRow["gst"], existing.gstRate)
            : existing.gstRate,
          description: getRowVal(firstRow, "description") ?? existing.description,
          productCost: hasRowField(firstRow, "cost", "productcost")
            ? parseNumericValue(firstRow["cost"] ?? firstRow["productcost"], existing.productCost)
            : existing.productCost,
          dealerRate: hasRowField(firstRow, "dealerrate")
            ? parseNumericValue(firstRow["dealerrate"], existing.dealerRate)
            : existing.dealerRate,
          retailRate: hasRowField(firstRow, "retailrate")
            ? parseNumericValue(firstRow["retailrate"], existing.retailRate)
            : existing.retailRate,
          mrp: getRowVal(firstRow, "mrp") ?? existing.mrp,
          openingStock: hasRowField(firstRow, "openingstock", "stock", "qty")
            ? parseIntegerValue(firstRow["openingstock"] ?? firstRow["stock"] ?? firstRow["qty"], existing.openingStock)
            : existing.openingStock,
          minimumStock: hasRowField(firstRow, "minimumstock", "minstock")
            ? parseIntegerValue(firstRow["minimumstock"] ?? firstRow["minstock"], existing.minimumStock)
            : existing.minimumStock,
          reorderLevelStock: hasRowField(firstRow, "reorderlevelstock", "reorderlevel")
            ? parseIntegerValue(firstRow["reorderlevelstock"] ?? firstRow["reorderlevel"], existing.reorderLevelStock)
            : existing.reorderLevelStock,
          productPoints: hasRowField(firstRow, "productpoints")
            ? parseNumericValue(firstRow["productpoints"], existing.productPoints)
            : existing.productPoints,
          isPaired: hasRowField(firstRow, "ispaired")
            ? parseBooleanValue(firstRow["ispaired"], existing.isPaired)
            : existing.isPaired,
          availability: getRowVal(firstRow, "availability") ?? existing.availability,
          warehouseStocks,
          rackAddress: getRowVal(firstRow, "rackaddress", "rack") ?? existing.rackAddress,
          asin: getRowVal(firstRow, "asin") ?? existing.asin,
          myntraSku: getRowVal(firstRow, "myntrasku", "myntra") ?? existing.myntraSku,
          fsnCode: getRowVal(firstRow, "fsncode", "fsn") ?? existing.fsnCode,
          isActive: hasRowField(firstRow, "active", "isactive")
            ? parseBooleanValue(firstRow["active"] ?? firstRow["isactive"], existing.isActive)
            : existing.isActive,
        };
        await productService.update(existing.id, updatePayload);
        updatedCount++;
      } else {
        // CREATE NEW PRODUCT
        const attributes: Array<{ attributeName: string; attributeValue?: string }> = [];
        if (colors.length > 0) {
          attributes.push({ attributeName: "Colour", attributeValue: colors.join(", ") });
        }
        if (sizes.length > 0) {
          attributes.push({ attributeName: "Size", attributeValue: sizes.join(", ") });
        }
        const genderVal = getRowVal(firstRow, "gender");
        if (genderVal) {
          attributes.push({ attributeName: "Gender", attributeValue: genderVal });
        }

        const parsedOpeningStock =
          parseIntegerValue(firstRow["openingstock"] ?? firstRow["stock"] ?? firstRow["qty"], 0) ?? 0;
        const warehouseStocks = resolveWarehouseStocks(groupRows, parsedOpeningStock);
        const marketplaceVal = getRowVal(firstRow, "marketplace");

        const createPayload: any = {
          productName: productName || masterSku,
          masterSku,
          sku: variantSku || masterSku,
          marketplace: marketplaceVal
            ? marketplaceVal.split(",").map((s) => s.trim()).filter(Boolean)
            : ["All"],
          category: getRowVal(firstRow, "category") || "General",
          subCategory: getRowVal(firstRow, "subcategory", "subcat") || undefined,
          brand: getRowVal(firstRow, "brand", "brandname") || undefined,
          referenceParty: getRowVal(firstRow, "referenceparty") || undefined,
          unit: getRowVal(firstRow, "unit", "uom") || "Pcs",
          colors: colors.length > 0 ? colors : undefined,
          sizeList: sizes.length > 0 ? sizes.join(", ") : getRowVal(firstRow, "sizelist") || undefined,
          gender: genderVal || undefined,
          hsnCode: getRowVal(firstRow, "hsncode", "hsn") || undefined,
          gstRate: parseNumericValue(firstRow["gstrate"] ?? firstRow["gst"]),
          description: getRowVal(firstRow, "description") || undefined,
          productCost: parseNumericValue(firstRow["cost"] ?? firstRow["productcost"]),
          dealerRate: parseNumericValue(firstRow["dealerrate"]),
          retailRate: parseNumericValue(firstRow["retailrate"]),
          mrp: getRowVal(firstRow, "mrp") || undefined,
          openingStock: parsedOpeningStock,
          minimumStock: parseIntegerValue(firstRow["minimumstock"] ?? firstRow["minstock"], 0),
          reorderLevelStock: parseIntegerValue(firstRow["reorderlevelstock"] ?? firstRow["reorderlevel"], 0),
          productPoints: parseNumericValue(firstRow["productpoints"], 1),
          isPaired: hasRowField(firstRow, "ispaired")
            ? parseBooleanValue(firstRow["ispaired"], false)
            : false,
          availability: getRowVal(firstRow, "availability") || "Public",
          warehouseStocks,
          rackAddress: getRowVal(firstRow, "rackaddress", "rack") || undefined,
          asin: getRowVal(firstRow, "asin") || undefined,
          myntraSku: getRowVal(firstRow, "myntrasku", "myntra") || undefined,
          fsnCode: getRowVal(firstRow, "fsncode", "fsn") || undefined,
          attributes: attributes.length > 0 ? attributes : undefined,
          isActive: hasRowField(firstRow, "active", "isactive")
            ? parseBooleanValue(firstRow["active"] ?? firstRow["isactive"], true)
            : true,
        };
        await productService.create(createPayload);
        importedCount++;
      }
    } catch (err: any) {
      errors.push(`${groupKey}: ${err.message || "Failed to process"}`);
    }
  }

  return { importedCount, updatedCount, errors };
}

/**
 * Helper to create or update Materials from parsed Excel / CSV rows.
 * Resiliently handles missing optional fields, brand defaults, units, pricing and rack address.
 */
export async function handleCreateOrUpdateMaterialsFromRows(
  rows: Record<string, any>[]
): Promise<{ importedCount: number; updatedCount: number; errors: string[] }> {
  if (rows.length === 0) {
    throw new Error("No data rows found in the uploaded material file.");
  }

  let existingMaterials: any[] = [];
  try {
    const res = await materialService.getAll();
    existingMaterials = res?.data || [];
  } catch (_) { }

  let importedCount = 0;
  let updatedCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;

    const sku = String(row["sku"] || row["materialsku"] || "").trim();
    let masterSku = String(row["mastersku"] || "").trim();
    if (!masterSku && sku) {
      const lastDash = sku.lastIndexOf("-");
      masterSku = lastDash > 0 ? sku.slice(0, lastDash) : sku;
    }
    const rawName = row["materialname"] || row["name"] || row["itemname"];
    const materialName = rawName ? String(rawName).trim() : (masterSku || sku);

    if (!sku && !masterSku && !materialName) {
      continue;
    }

    const existing = existingMaterials.find((m) =>
      (sku && m.sku && m.sku.toLowerCase() === sku.toLowerCase()) ||
      (masterSku && m.masterSku && m.masterSku.toLowerCase() === masterSku.toLowerCase()) ||
      (materialName && m.materialName && m.materialName.toLowerCase() === materialName.toLowerCase())
    );

    if (existing) {
      // UPDATE EXISTING: Preserve untouched fields
      const updatePayload: any = {
        materialName: materialName || existing.materialName,
        masterSku: masterSku || existing.masterSku,
        sku: sku || existing.sku,
        category: getRowVal(row, "category") ?? existing.category,
        subCategory: getRowVal(row, "subcategory") ?? existing.subCategory,
        brand: getRowVal(row, "brand") ?? existing.brand,
        unit: getRowVal(row, "unit") ?? existing.unit,
        manufacturingGroup: getRowVal(row, "manufacturinggroup") ?? existing.manufacturingGroup,
        costApplyingMode: getRowVal(row, "costapplyingmode") ?? existing.costApplyingMode,
        width: hasRowField(row, "width") ? parseNumericValue(row["width"], existing.width) : existing.width,
        gsm: hasRowField(row, "gsm") ? parseNumericValue(row["gsm"], existing.gsm) : existing.gsm,
        hsnCode: getRowVal(row, "hsncode", "hsn") ?? existing.hsnCode,
        gstRate: hasRowField(row, "gstrate", "gst")
          ? parseNumericValue(row["gstrate"] ?? row["gst"], existing.gstRate)
          : existing.gstRate,
        materialCost: hasRowField(row, "materialcost", "cost", "openingrate")
          ? parseNumericValue(row["materialcost"] ?? row["cost"] ?? row["openingrate"], existing.materialCost)
          : existing.materialCost,
        salesRate: hasRowField(row, "salesrate", "rate")
          ? parseNumericValue(row["salesrate"] ?? row["rate"], existing.salesRate)
          : existing.salesRate,
        openingStock: hasRowField(row, "openingstock", "stock", "qty")
          ? parseIntegerValue(row["openingstock"] ?? row["stock"] ?? row["qty"], existing.openingStock)
          : existing.openingStock,
        rackAddress: getRowVal(row, "rackaddress", "rack") ?? existing.rackAddress,
        isActive: hasRowField(row, "active", "isactive")
          ? parseBooleanValue(row["active"] ?? row["isactive"], existing.isActive)
          : existing.isActive,
      };

      try {
        await materialService.update(existing.id, updatePayload);
        updatedCount++;
      } catch (err: any) {
        errors.push(`Row ${rowNum} (${sku || materialName}): ${err.message || "Failed to update"}`);
      }
    } else {
      // CREATE NEW MATERIAL
      const createPayload: any = {
        materialName: materialName || masterSku || sku,
        masterSku: masterSku || sku,
        sku: sku || masterSku,
        category: getRowVal(row, "category") || "Fabric",
        subCategory: getRowVal(row, "subcategory") || undefined,
        brand: getRowVal(row, "brand") || undefined,
        unit: getRowVal(row, "unit") || "Mtr",
        manufacturingGroup: getRowVal(row, "manufacturinggroup") || "General",
        costApplyingMode: getRowVal(row, "costapplyingmode") || "FIFO",
        width: parseNumericValue(row["width"]),
        gsm: parseNumericValue(row["gsm"]),
        hsnCode: getRowVal(row, "hsncode", "hsn") || undefined,
        gstRate: parseNumericValue(row["gstrate"] ?? row["gst"]),
        materialCost: parseNumericValue(row["materialcost"] ?? row["cost"] ?? row["openingrate"]),
        salesRate: parseNumericValue(row["salesrate"] ?? row["rate"]),
        openingStock: parseIntegerValue(row["openingstock"] ?? row["stock"] ?? row["qty"], 0),
        rackAddress: getRowVal(row, "rackaddress", "rack") || undefined,
        isActive: hasRowField(row, "active", "isactive")
          ? parseBooleanValue(row["active"] ?? row["isactive"], true)
          : true,
      };

      try {
        await materialService.create(createPayload);
        importedCount++;
      } catch (err: any) {
        errors.push(`Row ${rowNum} (${sku || materialName}): ${err.message || "Failed to create"}`);
      }
    }
  }

  return { importedCount, updatedCount, errors };
}

/**
 * Handle File Upload with full validation and support for ADD & UPDATE across all 6 profiles
 */
export async function handleUploadFile({
  profile,
  sectionId,
  file,
  selectedFields,
}: {
  profile: ProfileKey;
  sectionId: string;
  file: File;
  selectedFields?: string[];
}): Promise<{ success: boolean; message: string }> {
  // Edge Case 1: Null or empty file check
  if (!file) {
    throw new Error("No file selected.");
  }

  // Edge Case 2: Zero byte empty file check
  if (file.size === 0) {
    throw new Error("The uploaded file is empty (0 bytes).");
  }

  // Edge Case 3: File extension validation
  const lowerName = file.name.toLowerCase();
  const isExcel = lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls");
  const isCsv = lowerName.endsWith(".csv");

  if (!isExcel && !isCsv) {
    throw new Error("Invalid file format. Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.");
  }

  await validateUpdateFile(profile, sectionId, file, selectedFields);

  if (!sectionId.endsWith("-create")) {
    const valForm = new FormData();
    valForm.append("file", file);
    valForm.append("profile", profile);
    valForm.append("sectionId", sectionId);
    valForm.append("selectedFields", JSON.stringify(selectedFields ?? []));
    const valRes = await fetchWithAuth(`${API_BASE_URL}/upload-excel/validate-update`, {
      method: "POST",
      body: valForm,
    });
    if (!valRes.ok) {
      const valJson = await valRes.json().catch(() => ({}));
      throw new Error(valJson?.message || "Uploaded headers do not match the selected fields.");
    }
  }

  switch (profile) {
    case "product": {
      // Use the fast single-request backend bulk importer for Create New Product
      if (sectionId === "product-create") {
        try {
          const res = await productService.importExcel(file, undefined, true, true);
          return {
            success: res.success !== false,
            message: res.message || "Products created/imported successfully!",
          };
        } catch (err: any) {
          const errMsg = err.response?.data?.message || err.message || "";
          throw new Error(errMsg || "Failed to process product Excel file.");
        }
      }

      // For update sections: enforce strict update-existing mode on the backend
      try {
        const res = await productService.importExcel(file, undefined, false, false, true);
        return {
          success: res.success !== false,
          message: res.message || "Products updated successfully!",
        };
      } catch (err: any) {
        const errMsg = err.response?.data?.message || err.message || "";
        throw new Error(errMsg || "Failed to process product Excel file.");
      }
    }

    case "material": {
      if (sectionId === "material-create") {
        const res = await materialService.importExcel(file, undefined, true);
        return {
          success: res.success !== false,
          message: res.message || "Materials imported successfully!",
        };
      }

      try {
        const rows = await parseFileToRows(file);
        if (rows.length === 0) {
          throw new Error("No data rows found in the uploaded material file.");
        }

        const res = await materialService.getAll();
        const existingMaterials: any[] = res?.data || [];

        let updatedCount = 0;
        const errors: string[] = [];
        const updateTasks: Array<() => Promise<void>> = [];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const rowNum = i + 2;

          const lookupSku = String(row["materialsku"] || row["sku"] || "").trim();
          const variantSku = String(row["variantsku"] || "").trim();
          if (!lookupSku && !variantSku) {
            errors.push(`Row ${rowNum}: Material SKU is required.`);
            continue;
          }

          const lookupLower = lookupSku.toLowerCase();
          const variantLower = variantSku.toLowerCase();
          const existing =
            (variantLower
              ? existingMaterials.find((m) =>
                Array.isArray(m.variants) &&
                m.variants.some(
                  (v: any) =>
                    v.variantSku &&
                    String(v.variantSku).trim().toLowerCase() === variantLower
                )
              )
              : undefined) ||
            existingMaterials.find(
              (m) => m.sku && String(m.sku).trim().toLowerCase() === lookupLower
            ) ||
            existingMaterials.find(
              (m) =>
                !m.sku &&
                m.masterSku &&
                String(m.masterSku).trim().toLowerCase() === lookupLower
            ) ||
            existingMaterials.find(
              (m) =>
                (m.masterSku && String(m.masterSku).trim().toLowerCase() === lookupLower) ||
                (m.id && String(m.id).trim().toLowerCase() === lookupLower)
            );

          if (!existing) {
            errors.push(`Row ${rowNum}: Material with SKU "${variantSku || lookupSku}" not found.`);
            continue;
          }

          const matchedVariant =
            variantLower && Array.isArray(existing.variants)
              ? existing.variants.find(
                (v: any) =>
                  v.variantSku &&
                  String(v.variantSku).trim().toLowerCase() === variantLower
              )
              : undefined;

          if (sectionId === "material-rack-address" && matchedVariant) {
            if (hasRowField(row, "rackaddress", "rack")) {
              const rackAddress = getRowVal(row, "rackaddress", "rack") ?? "";
              updateTasks.push(async () => {
                try {
                  await materialVariantService.update(matchedVariant.id, { rackAddress });
                  updatedCount++;
                } catch (err: any) {
                  errors.push(
                    `Row ${rowNum} (${variantSku || lookupSku}): ${err.message || "Failed to update"}`
                  );
                }
              });
            }
            continue;
          }

          // Strict partial payload containing only fields present in the uploaded update sheet
          const updatePayload: Record<string, any> = {};

          if (hasRowField(row, "sku")) {
            const v = getRowVal(row, "sku");
            if (v) updatePayload.sku = v;
          }
          if (hasRowField(row, "mastersku")) {
            const v = getRowVal(row, "mastersku");
            if (v) updatePayload.masterSku = v;
          }
          if (hasRowField(row, "materialname", "name", "itemname")) {
            const v = getRowVal(row, "materialname", "name", "itemname");
            if (v) updatePayload.materialName = v;
          }
          if (hasRowField(row, "category")) {
            const v = getRowVal(row, "category");
            if (v) updatePayload.category = v;
          }
          if (hasRowField(row, "subcategory")) {
            updatePayload.subCategory = getRowVal(row, "subcategory") ?? null;
          }
          if (hasRowField(row, "manufacturinggroup")) {
            updatePayload.manufacturingGroup = getRowVal(row, "manufacturinggroup") ?? null;
          }
          if (hasRowField(row, "unit")) {
            updatePayload.unit = getRowVal(row, "unit") ?? null;
          }
          if (hasRowField(row, "sizelist")) {
            updatePayload.sizeList = getRowVal(row, "sizelist") ?? null;
          }
          if (hasRowField(row, "gender")) {
            updatePayload.gender = getRowVal(row, "gender") ?? null;
          }
          if (hasRowField(row, "hsncode", "hsn")) {
            updatePayload.hsnCode = getRowVal(row, "hsncode", "hsn") ?? null;
          }
          if (hasRowField(row, "gst", "gstrate")) {
            const n = parseNumericValue(row["gst"] ?? row["gstrate"]);
            if (n !== undefined) updatePayload.gstRate = n;
          }
          if (hasRowField(row, "brandname", "brand")) {
            updatePayload.brand = getRowVal(row, "brandname", "brand") ?? undefined;
          }
          if (hasRowField(row, "active", "isactive") && String(row["active"] ?? row["isactive"]).trim() !== "") {
            updatePayload.isActive = parseBooleanValue(row["active"] ?? row["isactive"], existing.isActive);
          }
          if (hasRowField(row, "minimumstock", "minstock")) {
            const n = parseIntegerValue(row["minimumstock"] ?? row["minstock"]);
            if (n !== undefined) updatePayload.minimumStock = n;
          }
          if (hasRowField(row, "materialpoints")) {
            const n = parseNumericValue(row["materialpoints"]);
            if (n !== undefined) updatePayload.materialPoints = n;
          }
          if (hasRowField(row, "ispaired", "paired") && String(row["ispaired"] ?? row["paired"]).trim() !== "") {
            updatePayload.isPaired = parseBooleanValue(row["ispaired"] ?? row["paired"], existing.isPaired);
          }
          if (hasRowField(row, "availability")) {
            updatePayload.availability = getRowVal(row, "availability") ?? null;
          }
          if (hasRowField(row, "costapplyingmode")) {
            updatePayload.costApplyingMode = getRowVal(row, "costapplyingmode") ?? null;
          }
          if (hasRowField(row, "foruse")) {
            updatePayload.forUse = getRowVal(row, "foruse") ?? null;
          }
          if (hasRowField(row, "ledgergroup")) {
            updatePayload.ledgerGroup = getRowVal(row, "ledgergroup") ?? null;
          }
          if (hasRowField(row, "materialcost", "cost", "openingrate")) {
            const n = parseNumericValue(row["materialcost"] ?? row["cost"] ?? row["openingrate"]);
            if (n !== undefined) updatePayload.materialCost = n;
          }
          if (hasRowField(row, "salesrate")) {
            const n = parseNumericValue(row["salesrate"]);
            if (n !== undefined) updatePayload.salesRate = n;
          }
          if (hasRowField(row, "dealerrate")) {
            const n = parseNumericValue(row["dealerrate"]);
            if (n !== undefined) updatePayload.dealerRate = n;
          }
          if (hasRowField(row, "retailrate")) {
            const n = parseNumericValue(row["retailrate"]);
            if (n !== undefined) updatePayload.retailRate = n;
          }
          if (hasRowField(row, "mrp")) {
            const v = getRowVal(row, "mrp");
            if (v) updatePayload.mrp = v;
          }
          if (hasRowField(row, "reorderlevelstock", "reorderlevel")) {
            const n = parseIntegerValue(row["reorderlevelstock"] ?? row["reorderlevel"]);
            if (n !== undefined) updatePayload.reorderLevelStock = n;
          }
          if (hasRowField(row, "less")) {
            const n = parseNumericValue(row["less"]);
            if (n !== undefined) updatePayload.less = n;
          }
          if (hasRowField(row, "openingstock", "stock")) {
            const n = parseIntegerValue(row["openingstock"] ?? row["stock"]);
            if (n !== undefined) updatePayload.openingStock = n;
          }
          if (hasRowField(row, "width")) {
            const n = parseNumericValue(row["width"]);
            if (n !== undefined) updatePayload.width = n;
          }
          if (hasRowField(row, "gsm")) {
            const n = parseNumericValue(row["gsm"]);
            if (n !== undefined) updatePayload.gsm = n;
          }
          if (hasRowField(row, "rackaddress", "rack")) {
            updatePayload.rackAddress = getRowVal(row, "rackaddress", "rack") ?? null;
          }

          updateTasks.push(async () => {
            try {
              await materialService.update(existing.id, updatePayload as any);
              updatedCount++;
            } catch (err: any) {
              errors.push(`Row ${rowNum} (${lookupSku}): ${err.message || "Failed to update"}`);
            }
          });
        }

        if (errors.length === 0) {
          await runConcurrent(updateTasks, 10);
        }

        if (errors.length > 0) {
          throw new Error(`Material update failed: ${errors.slice(0, 3).join(" | ")}`);
        }

        return {
          success: true,
          message:
            updatedCount > 0
              ? `Successfully updated ${updatedCount} material record(s).`
              : "No material records were processed.",
        };
      } catch (err: any) {
        throw new Error(err.message || "Failed to process material Excel file.");
      }
    }

    case "employee": {
      if (sectionId === "employee-create") {
        const res = await employeeService.importExcel(file);
        return {
          success: res.success !== false,
          message: res.message || "Employees imported successfully.",
        };
      }
      try {
        const rows = await parseFileToRows(file);
        if (rows.length === 0) {
          throw new Error("No data rows found in the uploaded employee file.");
        }

        let existingEmployees: any[] = [];
        try {
          existingEmployees = await fetchAllEmployeesForExcel();
        } catch (_) { }

        let importedCount = 0;
        let updatedCount = 0;
        const errors: string[] = [];
        const updateTasks: Array<() => Promise<void>> = [];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const rowNum = i + 2;

          const employeeId = String(row["employeeid"] || row["empid"] || "").trim();
          const fullName = String(row["fullname"] || row["name"] || row["employeename"] || "").trim();
          const contactNo = String(row["mobileno"] || row["mobilenumber"] || row["mobile"] || row["phone"] || row["contactno"] || "").trim();
          const email = String(row["email"] || row["personalemail"] || "").trim();

          if (!employeeId) {
            errors.push(`Row ${rowNum}: Employee ID is required.`);
            continue;
          }

          const empIdLower = employeeId.toLowerCase();
          const existing = existingEmployees.find(
            (e) =>
              (e.employeeId && String(e.employeeId).trim().toLowerCase() === empIdLower) ||
              (e.id && String(e.id).trim().toLowerCase() === empIdLower)
          );

          if (existing) {
            const updatePayload: any = {};

            if (hasRowField(row, "fullname", "employeename", "name") && fullName) {
              updatePayload.fullName = fullName;
            }
            if (hasRowField(row, "firstname")) {
              const v = getRowVal(row, "firstname");
              if (v) updatePayload.firstName = v;
            }
            if (hasRowField(row, "lastname")) {
              updatePayload.lastName = getRowVal(row, "lastname") ?? "";
            }
            if (hasRowField(row, "machinecode")) {
              updatePayload.machineCode = getRowVal(row, "machinecode") ?? null;
            }
            if (hasRowField(row, "dateofbirth", "dob")) {
              updatePayload.dob = getRowVal(row, "dateofbirth", "dob") ?? null;
            }
            if (hasRowField(row, "department")) {
              const v = getRowVal(row, "department");
              if (v) updatePayload.department = v;
            }
            if (hasRowField(row, "designation")) {
              const v = getRowVal(row, "designation");
              if (v) updatePayload.designation = v;
            }
            if (hasRowField(row, "activestatus", "active", "isactive")) {
              updatePayload.isActive = parseBooleanValue(
                row["activestatus"] ?? row["active"] ?? row["isactive"],
                existing.isActive
              );
            }
            if (hasRowField(row, "mobileno", "mobilenumber", "mobile", "phone", "contactno") && contactNo) {
              updatePayload.contactNo = contactNo;
            }
            if (hasRowField(row, "email", "personalemail")) {
              updatePayload.email = email || null;
            }
            if (hasRowField(row, "presentaddress", "addressline1", "address")) {
              updatePayload.addressLine1 = getRowVal(row, "presentaddress", "addressline1", "address") ?? null;
            }
            if (hasRowField(row, "permanentaddress", "addressline2")) {
              updatePayload.addressLine2 = getRowVal(row, "permanentaddress", "addressline2") ?? null;
            }
            if (hasRowField(row, "aadharno", "aadhaarno", "aadharcardnumber")) {
              updatePayload.aadhaarNo = getRowVal(row, "aadharno", "aadhaarno", "aadharcardnumber") ?? null;
            }
            if (hasRowField(row, "basicsalary", "salary")) {
              const numVal = parseNumericValue(row["basicsalary"] ?? row["salary"]);
              if (numVal !== undefined) updatePayload.basicSalary = numVal;
            }
            if (hasRowField(row, "city")) {
              updatePayload.city = getRowVal(row, "city") ?? null;
            }
            if (hasRowField(row, "state")) {
              updatePayload.state = getRowVal(row, "state") ?? null;
            }
            if (hasRowField(row, "pincode")) {
              updatePayload.pincode = getRowVal(row, "pincode") ?? null;
            }
            if (hasRowField(row, "bankname")) {
              updatePayload.bankName = getRowVal(row, "bankname") ?? null;
            }
            if (hasRowField(row, "accountnumber", "bankaccountnumber")) {
              updatePayload.accountNumber = getRowVal(row, "accountnumber", "bankaccountnumber") ?? null;
            }
            if (hasRowField(row, "accountholdername")) {
              updatePayload.accountHolderName = getRowVal(row, "accountholdername") ?? null;
            }
            if (hasRowField(row, "branchname")) {
              updatePayload.branchName = getRowVal(row, "branchname") ?? null;
            }
            if (hasRowField(row, "ifsccode", "ifsc")) {
              const v = getRowVal(row, "ifsccode", "ifsc");
              updatePayload.ifscCode = v ? v.toUpperCase() : null;
            }

            updateTasks.push(async () => {
              try {
                await employeeService.updateEmployee(existing.id, updatePayload);
                updatedCount++;
              } catch (err: any) {
                errors.push(`Row ${rowNum} (${employeeId}): ${err.message || "Failed to update"}`);
              }
            });
          } else {
            errors.push(`Row ${rowNum}: Employee with ID "${employeeId}" not found.`);
          }
        }

        await runConcurrent(updateTasks, 10);

        if (errors.length > 0) {
          throw new Error(`Employee update failed: ${errors.slice(0, 3).join(" | ")}`);
        }

        let message = "";
        if (importedCount > 0 && updatedCount > 0) {
          message = `Successfully imported ${importedCount} new employee(s) and updated ${updatedCount} existing employee(s).`;
        } else if (importedCount > 0) {
          message = `Successfully imported ${importedCount} new employee(s).`;
        } else if (updatedCount > 0) {
          message = `Successfully updated ${updatedCount} existing employee(s).`;
        } else {
          message = "No employee records were processed.";
        }
        return { success: true, message };
      } catch (err: any) {
        throw new Error(err.message || "Failed to process employee file.");
      }
    }

    case "company": {
      if (sectionId === "company-create") {
        const res = await companyService.importExcel(file);
        return {
          success: res.success !== false,
          message: res.message || "Company profiles imported successfully.",
        };
      }
      try {
        const rows = await parseFileToRows(file);
        if (rows.length === 0) {
          throw new Error("No data rows found in the uploaded company file.");
        }

        let existingCompanies: any[] = [];
        try {
          const res = await companyService.getCompanies({ pageSize: 500 });
          existingCompanies = res?.data || [];
        } catch (_) { }

        let importedCount = 0;
        let updatedCount = 0;
        const errors: string[] = [];
        const updateTasks: Array<() => Promise<void>> = [];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const rowNum = i + 2;

          const companyCode = String(row["companycode"] || row["code"] || "").trim();
          const companyName = String(row["companyname"] || row["name"] || "").trim();
          const gstNumber = String(row["gstnumber"] || row["gstin"] || row["gst"] || "").trim().toUpperCase();

          if (!companyName && !gstNumber && !companyCode) {
            errors.push(`Row ${rowNum}: Company Name or GST Number is required.`);
            continue;
          }

          const existing =
            existingCompanies.find((c) => gstNumber && c.gstNumber && c.gstNumber.toUpperCase() === gstNumber) ||
            existingCompanies.find((c) => companyCode && c.id && c.id.toLowerCase() === companyCode.toLowerCase()) ||
            existingCompanies.find(
              (c) =>
                !c.isBranch &&
                companyCode &&
                ((c.companyCode && c.companyCode.toLowerCase() === companyCode.toLowerCase()) ||
                  (c.abbreviation && c.abbreviation.toLowerCase() === companyCode.toLowerCase()))
            ) ||
            existingCompanies.find(
              (c) => companyCode && c.companyCode && c.companyCode.toLowerCase() === companyCode.toLowerCase()
            ) ||
            existingCompanies.find(
              (c) => companyName && c.companyName && c.companyName.toLowerCase() === companyName.toLowerCase()
            );

          if (existing) {
            const updatePayload: any = {};
            if (companyCode && companyCode.toLowerCase() !== String(existing.id || "").toLowerCase()) {
              updatePayload.companyCode = companyCode;
              updatePayload.abbreviation = companyCode;
            }
            const nextCompanyName = getRowVal(row, "companyname", "name");
            if (nextCompanyName !== undefined) updatePayload.companyName = nextCompanyName;
            const nextOwnerName = getRowVal(row, "ownername", "owner");
            if (nextOwnerName !== undefined) updatePayload.ownerName = nextOwnerName;
            const nextGst = getRowVal(row, "gstnumber", "gstin", "gst");
            if (nextGst !== undefined) updatePayload.gstNumber = nextGst.toUpperCase();
            const nextPan = getRowVal(row, "pannumber", "pan");
            if (nextPan !== undefined) updatePayload.panNumber = nextPan.toUpperCase();
            const nextEmail = getRowVal(row, "email");
            if (nextEmail !== undefined) updatePayload.email = nextEmail;
            const nextPhone = getRowVal(row, "phone", "contactno", "mobile");
            if (nextPhone !== undefined) updatePayload.phone = nextPhone;
            const nextLegal = getRowVal(row, "legalname");
            if (nextLegal !== undefined) updatePayload.legalName = nextLegal;
            const nextBrand = getRowVal(row, "brandname");
            if (nextBrand !== undefined) updatePayload.brandName = nextBrand;
            const nextBizType = getRowVal(row, "businesstype");
            if (nextBizType !== undefined) updatePayload.businessType = nextBizType;
            const nextWebsite = getRowVal(row, "website");
            if (nextWebsite !== undefined) updatePayload.website = nextWebsite;
            const nextStatus = getRowVal(row, "status");
            if (nextStatus !== undefined) updatePayload.status = nextStatus.toUpperCase();
            const nextAddr1 = getRowVal(row, "addressline1", "address");
            if (nextAddr1 !== undefined) {
              updatePayload.addressLine1 = nextAddr1;
              updatePayload.billingAddress1 = nextAddr1;
            }
            const nextAddr2 = getRowVal(row, "addressline2");
            if (nextAddr2 !== undefined) {
              updatePayload.addressLine2 = nextAddr2;
              updatePayload.billingAddress2 = nextAddr2;
            }
            const nextCity = getRowVal(row, "city");
            if (nextCity !== undefined) {
              updatePayload.city = nextCity;
              updatePayload.billingCity = nextCity;
            }
            const nextState = getRowVal(row, "state");
            if (nextState !== undefined) {
              updatePayload.state = nextState;
              updatePayload.billingState = nextState;
            }
            const nextStateCode = getRowVal(row, "statecode");
            if (nextStateCode !== undefined) updatePayload.stateCode = nextStateCode;
            const nextPincode = getRowVal(row, "pincode");
            if (nextPincode !== undefined) {
              updatePayload.pincode = nextPincode;
              updatePayload.billingPincode = nextPincode;
            }
            const nextBillingAddr = getRowVal(row, "billingaddress");
            if (nextBillingAddr !== undefined) {
              updatePayload.billingAddress1 = nextBillingAddr;
              if (nextAddr1 === undefined) updatePayload.addressLine1 = nextBillingAddr;
            }
            const nextShippingAddr = getRowVal(row, "shippingaddress");
            if (nextShippingAddr !== undefined) {
              updatePayload.shippingAddress1 = nextShippingAddr;
              updatePayload.shippingSameAsBilling = false;
            }
            const nextBank = getRowVal(row, "bankname");
            if (nextBank !== undefined) updatePayload.bankName = nextBank;
            const nextAccNo = getRowVal(row, "accountnumber", "accountno");
            if (nextAccNo !== undefined) updatePayload.accountNumber = nextAccNo;
            const nextIfsc = getRowVal(row, "ifsccode", "ifsc");
            if (nextIfsc !== undefined) updatePayload.ifscCode = nextIfsc.toUpperCase();
            const nextBranch = getRowVal(row, "branchname");
            if (nextBranch !== undefined) updatePayload.branchName = nextBranch;
            const nextAccType = getRowVal(row, "accounttype");
            if (nextAccType !== undefined) updatePayload.accountType = nextAccType;
            const nextUpi = getRowVal(row, "upiid");
            if (nextUpi !== undefined) updatePayload.upiId = nextUpi;
            const nextTaxPrefix = getRowVal(row, "taxinvoiceprefix");
            if (nextTaxPrefix !== undefined) updatePayload.taxInvoicePrefix = nextTaxPrefix;
            const nextRetailPrefix = getRowVal(row, "retailinvoiceprefix");
            if (nextRetailPrefix !== undefined) updatePayload.retailInvoicePrefix = nextRetailPrefix;

            updateTasks.push(async () => {
              try {
                await companyService.updateCompany(existing.id, updatePayload);
                updatedCount++;
              } catch (err: any) {
                errors.push(`Row ${rowNum} (${companyName || gstNumber || companyCode}): ${err.message || "Failed to update"}`);
              }
            });
          } else {
            errors.push(`Row ${rowNum}: Company with code "${companyCode || companyName || gstNumber}" not found.`);
          }
        }

        await runConcurrent(updateTasks, 10);

        if (errors.length > 0) {
          throw new Error(`Company update failed: ${errors.slice(0, 3).join(" | ")}`);
        }

        let message = "";
        if (importedCount > 0 && updatedCount > 0) {
          message = `Successfully imported ${importedCount} new company profile(s) and updated ${updatedCount} existing profile(s).`;
        } else if (importedCount > 0) {
          message = `Successfully imported ${importedCount} new company profile(s).`;
        } else if (updatedCount > 0) {
          message = `Successfully updated ${updatedCount} existing company profile(s).`;
        } else {
          message = "No company records were processed.";
        }
        return { success: true, message };
      } catch (err: any) {
        throw new Error(err.message || "Failed to process company file.");
      }
    }

    case "ledger": {
      if (sectionId === "ledger-create") {
        const res = await ledgerService.importExcel(file);
        return {
          success: res.success !== false,
          message: res.message || "Ledgers imported successfully.",
        };
      }
      try {
        const rows = await parseFileToRows(file);
        if (rows.length === 0) {
          throw new Error("No data rows found in the uploaded ledger file.");
        }

        let existingLedgers: any[] = [];
        try {
          const res = await ledgerService.getLedgers({ pageSize: 1000 });
          existingLedgers = res?.data || [];
        } catch (_) { }

        let importedCount = 0;
        let updatedCount = 0;
        const errors: string[] = [];
        const updateTasks: Array<() => Promise<void>> = [];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const rowNum = i + 2;

          const partyName = String(row["ledgername"] || row["partyname"] || row["name"] || "").trim();
          const accountCode = String(row["accountcode"] || row["code"] || row["alias"] || "").trim();
          const gstin = String(row["gstin"] || row["gstnumber"] || row["gst"] || "").trim().toUpperCase();

          if (!partyName && !accountCode) {
            errors.push(`Row ${rowNum}: Ledger Name or Account Code is required.`);
            continue;
          }

          const existing = existingLedgers.find((l) =>
            (partyName && l.partyName && l.partyName.toLowerCase() === partyName.toLowerCase()) ||
            (partyName && l.id && l.id.toLowerCase() === partyName.toLowerCase()) ||
            (accountCode && l.accountCode && l.accountCode.toLowerCase() === accountCode.toLowerCase()) ||
            (gstin && l.gstin && l.gstin.toUpperCase() === gstin)
          );

          if (existing) {
            const updatePayload: any = {};
            if (partyName && partyName.toLowerCase() !== String(existing.id || "").toLowerCase()) {
              updatePayload.partyName = partyName;
            }
            const nextAlias = getRowVal(row, "alias");
            if (nextAlias !== undefined) {
              updatePayload.alias = nextAlias;
              updatePayload.accountCode = nextAlias;
            }
            const nextHead = getRowVal(row, "accounthead", "head", "group");
            if (nextHead !== undefined) updatePayload.accountHead = nextHead;
            const nextContact = getRowVal(row, "contactperson", "contactname");
            if (nextContact !== undefined) updatePayload.contactPerson = nextContact;
            const nextGstin = getRowVal(row, "gstno", "gstin", "gstnumber", "gst");
            if (nextGstin !== undefined) updatePayload.gstin = nextGstin.toUpperCase();
            const nextPan = getRowVal(row, "pannumber", "pan");
            if (nextPan !== undefined) updatePayload.pan = nextPan.toUpperCase();
            const nextMsme = getRowVal(row, "msmenumber", "msmenumebr");
            if (nextMsme !== undefined) updatePayload.msmeNumber = nextMsme;
            const nextLegal = getRowVal(row, "legalname");
            if (nextLegal !== undefined) updatePayload.legalName = nextLegal;
            const nextEmail = getRowVal(row, "email");
            if (nextEmail !== undefined) updatePayload.email = nextEmail;
            const nextPhone = getRowVal(row, "phone", "contactno");
            if (nextPhone !== undefined) updatePayload.phone = nextPhone;
            const nextAddr1 = getRowVal(row, "billingaddress", "addressline1", "address");
            if (nextAddr1 !== undefined) updatePayload.addressLine1 = nextAddr1;
            const nextCity = getRowVal(row, "billingcity", "city");
            if (nextCity !== undefined) updatePayload.city = nextCity;
            const nextState = getRowVal(row, "billingstate", "state");
            if (nextState !== undefined) updatePayload.state = nextState;
            const nextPin = getRowVal(row, "billingpincode", "pincode");
            if (nextPin !== undefined) updatePayload.pincode = nextPin;
            const nextShipAddr = getRowVal(row, "shippingaddress", "shippingaddress1");
            if (nextShipAddr !== undefined) {
              updatePayload.shippingAddress1 = nextShipAddr;
              updatePayload.shippingSameAsBilling = false;
            }
            const nextShipCity = getRowVal(row, "shippingcity");
            if (nextShipCity !== undefined) {
              updatePayload.shippingCity = nextShipCity;
              updatePayload.shippingSameAsBilling = false;
            }
            const nextShipState = getRowVal(row, "shippingstate");
            if (nextShipState !== undefined) {
              updatePayload.shippingState = nextShipState;
              updatePayload.shippingSameAsBilling = false;
            }
            const nextShipPin = getRowVal(row, "shippingpincode");
            if (nextShipPin !== undefined) {
              updatePayload.shippingPincode = nextShipPin;
              updatePayload.shippingSameAsBilling = false;
            }
            if (hasRowField(row, "openingbalance", "balance")) {
              const ob = parseNumericValue(row["openingbalance"] ?? row["balance"]);
              if (ob !== undefined) updatePayload.openingBalance = ob;
            }
            const nextBalType = getRowVal(row, "creditdebit", "balancetype");
            if (nextBalType !== undefined) {
              updatePayload.balanceType = nextBalType.toLowerCase().startsWith("d") ? "Debit" : "Credit";
            }
            if (hasRowField(row, "creditdebitlimit", "creditlimit")) {
              const lim = parseNumericValue(row["creditdebitlimit"] ?? row["creditlimit"]);
              if (lim !== undefined) {
                updatePayload.creditDebitLimit = lim;
                updatePayload.creditLimit = lim;
              }
            }
            if (hasRowField(row, "billduedays")) {
              const bdd = parseNumericValue(row["billduedays"]);
              if (bdd !== undefined) updatePayload.billDueDays = bdd;
            }
            const nextRef = getRowVal(row, "refname", "refcontactname");
            if (nextRef !== undefined) updatePayload.refContactName = nextRef;
            const nextBank = getRowVal(row, "bankname");
            if (nextBank !== undefined) updatePayload.bankName = nextBank;
            const nextAccNo = getRowVal(row, "accountnumber", "accountno");
            if (nextAccNo !== undefined) updatePayload.accountNumber = nextAccNo;
            const nextHolder = getRowVal(row, "holdername", "accountholdername");
            if (nextHolder !== undefined) updatePayload.accountHolderName = nextHolder;
            const nextBranch = getRowVal(row, "branchname");
            if (nextBranch !== undefined) updatePayload.branchName = nextBranch;
            const nextAccType = getRowVal(row, "accounttype");
            if (nextAccType !== undefined) updatePayload.accountType = nextAccType;
            const nextIfsc = getRowVal(row, "ifsccode", "ifsc");
            if (nextIfsc !== undefined) updatePayload.ifsc = nextIfsc.toUpperCase();
            if (hasRowField(row, "active", "isactive")) {
              updatePayload.isActive = parseBooleanValue(row["active"] ?? row["isactive"], existing.isActive);
            }

            updateTasks.push(async () => {
              try {
                await ledgerService.updateLedger(existing.id, updatePayload);
                updatedCount++;
              } catch (err: any) {
                errors.push(`Row ${rowNum} (${partyName || accountCode}): ${err.message || "Failed to update"}`);
              }
            });
          } else {
            errors.push(`Row ${rowNum}: Ledger "${partyName || accountCode}" not found.`);
          }
        }

        await runConcurrent(updateTasks, 10);

        if (errors.length > 0) {
          throw new Error(`Ledger update failed: ${errors.slice(0, 3).join(" | ")}`);
        }

        let message = "";
        if (importedCount > 0 && updatedCount > 0) {
          message = `Successfully imported ${importedCount} new ledger(s) and updated ${updatedCount} existing ledger(s).`;
        } else if (importedCount > 0) {
          message = `Successfully imported ${importedCount} new ledger(s).`;
        } else if (updatedCount > 0) {
          message = `Successfully updated ${updatedCount} existing ledger(s).`;
        } else {
          message = "No ledger records were processed.";
        }
        return { success: true, message };
      } catch (err: any) {
        throw new Error(err.message || "Failed to process ledger file.");
      }
    }

    case "salaried": {
      if (sectionId === "salaried-create") {
        const res = await salariedEmployeeService.importExcel(file);
        return {
          success: res.success !== false,
          message: res.message || "Attendance records imported successfully.",
        };
      }
      try {
        const rows = await parseFileToRows(file);
        if (rows.length === 0) {
          throw new Error("No data rows found in the uploaded salaried file.");
        }

        let salariedEmployees: any[] = [];
        try {
          salariedEmployees = await fetchAllSalariedEmployeesForExcel();
        } catch (_) { }

        const now = new Date();
        const calMonthNames = [
          "January", "February", "March", "April", "May", "June",
          "July", "August", "September", "October", "November", "December",
        ];
        const defaultMonthName =
          lastSelectedSalariedMonth || `${calMonthNames[now.getMonth()]} ${now.getFullYear()}`;
        const fiscalMonths = [
          "april", "may", "june", "july", "august", "september",
          "october", "november", "december", "january", "february", "march",
        ];

        const attendanceRecords: any[] = [];
        let updatedSalaryCount = 0;
        const errors: string[] = [];
        const salaryTasks: Array<() => Promise<void>> = [];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const rowNum = i + 2;

          const employeeId = String(row["employeeid"] || row["empid"] || "").trim();
          const employeeName = String(row["employeename"] || row["fullname"] || row["name"] || "").trim();
          const monthName = String(row["monthname"] || row["month"] || "").trim();
          const hasAbsentCol = hasRowField(row, "absenthours", "absent");
          const hasOtCol = hasRowField(row, "overtimehours", "overtime");
          const absentHours = parseNumericValue(row["absenthours"] ?? row["absent"], 0) ?? 0;
          const overtimeHours = parseNumericValue(row["overtimehours"] ?? row["overtime"], 0) ?? 0;
          const basicSalary = parseNumericValue(row["basicsalary"] ?? row["salary"]);
          const medicalAllowance = parseNumericValue(row["medicalallowance"]);
          const workingDays = parseNumericValue(row["workingdays"]);

          if (!employeeId) {
            errors.push(`Row ${rowNum}: Employee ID is required.`);
            continue;
          }

          const empIdLower = employeeId.toLowerCase();
          const matchedEmp = salariedEmployees.find(
            (e) =>
              (e.employeeId && String(e.employeeId).trim().toLowerCase() === empIdLower) ||
              (e.id && String(e.id).trim().toLowerCase() === empIdLower)
          );

          if (!matchedEmp) {
            errors.push(`Row ${rowNum}: Salaried employee with ID "${employeeId}" not found.`);
            continue;
          }

          if (monthName || hasAbsentCol || hasOtCol) {
            const targetMonth = monthName || defaultMonthName;
            const targetLower = targetMonth.toLowerCase();
            const resolvedIdx = fiscalMonths.findIndex((m) => targetLower.includes(m));
            const monthIndex = resolvedIdx >= 0 ? resolvedIdx : (now.getMonth() >= 3 ? now.getMonth() - 3 : now.getMonth() + 9);
            const yrMatch = targetMonth.match(/\b(20\d{2})\b/);
            const startYear = yrMatch
              ? (monthIndex >= 9 ? Number(yrMatch[1]) - 1 : Number(yrMatch[1]))
              : (now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1);

            attendanceRecords.push({
              employeeId: matchedEmp.employeeId || employeeId,
              employeeName: matchedEmp.fullName || matchedEmp.employeeName || employeeName,
              monthName: targetMonth,
              monthIndex,
              absentHours,
              overtimeHours,
              financialYear: `${startYear}-${startYear + 1}`,
            });
          }

          if (basicSalary !== undefined || medicalAllowance !== undefined || workingDays !== undefined) {
            const salaryPayload: Record<string, any> = {};
            if (basicSalary !== undefined) salaryPayload.basicSalary = basicSalary;
            if (medicalAllowance !== undefined) salaryPayload.medicalAllowance = medicalAllowance;
            if (workingDays !== undefined) salaryPayload.workingDays = Math.trunc(workingDays);

            salaryTasks.push(async () => {
              try {
                await salariedEmployeeService.updateSalaryDetails(matchedEmp.id, salaryPayload);
                updatedSalaryCount++;
              } catch (err: any) {
                errors.push(`Row ${rowNum} (${employeeId}): ${err.message}`);
              }
            });
          }
        }

        let importedAttendanceCount = 0;
        const attTask =
          attendanceRecords.length > 0 && errors.length === 0
            ? salariedEmployeeService
              .uploadAttendance(attendanceRecords, { upsert: true })
              .then((res) => {
                importedAttendanceCount = res?.importedCount ?? attendanceRecords.length;
              })
              .catch((err: any) => {
                errors.push(err.message || "Failed to upload attendance");
              })
            : Promise.resolve();

        await Promise.all([
          attTask,
          errors.length === 0 ? runConcurrent(salaryTasks, 10) : Promise.resolve(),
        ]);

        if (errors.length > 0) {
          throw new Error(`Salaried processing failed: ${errors.slice(0, 3).join(" | ")}`);
        }

        let message = "";
        if (importedAttendanceCount > 0 && updatedSalaryCount > 0) {
          message = `Processed ${importedAttendanceCount} attendance record(s) and updated ${updatedSalaryCount} salary record(s).`;
        } else if (importedAttendanceCount > 0) {
          message = `Successfully processed ${importedAttendanceCount} attendance record(s).`;
        } else if (updatedSalaryCount > 0) {
          message = `Successfully updated salary details for ${updatedSalaryCount} employee(s).`;
        } else {
          message = "Salaried file processed successfully.";
        }
        return { success: true, message };
      } catch (err: any) {
        throw new Error(err.message || "Failed to process salaried file.");
      }
    }

    case "productAnalytics": {
      if (sectionId === "product-analytics-create") {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetchWithAuth(`${API_BASE_URL}/amazon-analytics/import-excel`, {
          method: "POST",
          body: formData,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json?.message || "Failed to import Product Analytics Excel file.");
        }
        return {
          success: json.success !== false,
          message: json.message || "Product analytics records imported successfully!",
        };
      }
      try {
        const fileExt = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
        if (![".xlsx", ".xls", ".csv"].includes(fileExt)) {
          throw new Error(
            `Unsupported file format '${fileExt}'. Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.`
          );
        }

        const VALID_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        const normalizeDay = (rawDay: string): string | null => {
          const clean = rawDay.trim().toLowerCase();
          return VALID_DAYS.find((d) => d.toLowerCase() === clean) || null;
        };
        const isValidAnalyticsUrl = (rawUrl: string): boolean => {
          const trimmed = rawUrl.trim();
          if (!trimmed || /\s/.test(trimmed)) return false;
          const candidate = /^www\./i.test(trimmed) ? `https://${trimmed}` : trimmed;
          if (!/^https?:\/\//i.test(candidate)) return false;
          try {
            const parsed = new URL(candidate);
            return (
              (parsed.protocol === "http:" || parsed.protocol === "https:") &&
              Boolean(parsed.hostname) &&
              (parsed.hostname.includes(".") || parsed.hostname === "localhost")
            );
          } catch {
            return false;
          }
        };

        const isCreateSection = sectionId.includes("create");
        const parsedData: { sku: string; url?: string; operatorName?: string; day?: string }[] = [];
        const validationErrors: string[] = [];
        const isCsv = fileExt === ".csv";
        const isLegacyXls = fileExt === ".xls";

        const pushValidatedRow = ({
          rowNumber,
          sku,
          url,
          rawOperator,
          rawDay,
        }: {
          rowNumber: number;
          sku: string;
          url?: string;
          rawOperator?: string;
          rawDay?: string;
        }) => {
          if (!sku) {
            validationErrors.push(`Row ${rowNumber}: Missing 'Seller SKU'. Seller SKU is required for every row.`);
            return;
          }

          let validatedDay: string | undefined = undefined;
          if (rawDay) {
            const matched = normalizeDay(rawDay);
            if (!matched) {
              validationErrors.push(
                `Row ${rowNumber} (${sku}): Invalid Day '${rawDay}'. Allowed days are: Sunday, Monday, Tuesday, Wednesday, Thursday, Friday, Saturday.`
              );
            } else {
              validatedDay = matched;
            }
          }

          let normalizedUrl = url ? url.trim() : undefined;
          if (normalizedUrl) {
            if (/^www\./i.test(normalizedUrl)) normalizedUrl = `https://${normalizedUrl}`;
            if (!isValidAnalyticsUrl(normalizedUrl)) {
              validationErrors.push(
                `Row ${rowNumber} (${sku}): Invalid Product URL '${url}'. Must be a valid web link (e.g. https://www.amazon.in/dp/B0...).`
              );
            }
          } else if (isCreateSection) {
            validationErrors.push(`Row ${rowNumber} (${sku}): 'Product URL' is required when creating new Product Analytics records.`);
          }

          parsedData.push({
            sku,
            ...(normalizedUrl ? { url: normalizedUrl } : {}),
            ...(rawOperator ? { operatorName: rawOperator } : {}),
            ...(validatedDay ? { day: validatedDay } : {}),
          });
        };

        if (isCsv) {
          const text = await file.text();
          const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          if (lines.length <= 1) {
            throw new Error("The uploaded CSV file is empty. Please add at least one record with a valid Seller SKU.");
          }

          const rawHeaders = splitCsvLine(lines[0]);
          const headers = rawHeaders.map((h) => h.toLowerCase().trim());
          const skuIdx = headers.findIndex((h) => h.includes("sku"));
          const urlIdx = headers.findIndex((h) => h.includes("url") || h.includes("link") || h.includes("amazon"));
          const opIdx = headers.findIndex((h) => h.includes("operator"));
          const dayIdx = headers.findIndex((h) => h === "day" || h.includes("day"));

          if (skuIdx === -1) {
            throw new Error(
              "Invalid sheet format: Required 'Seller SKU' column was not found. Please ensure your CSV includes a 'Seller SKU' column header."
            );
          }

          for (let i = 1; i < lines.length; i++) {
            const cells = splitCsvLine(lines[i]);
            if (cells.every((c) => !c || !c.trim())) continue;
            pushValidatedRow({
              rowNumber: i + 1,
              sku: (cells[skuIdx] || "").trim(),
              url: urlIdx >= 0 ? (cells[urlIdx] || "").trim() : undefined,
              rawOperator: opIdx >= 0 ? (cells[opIdx] || "").trim() : undefined,
              rawDay: dayIdx >= 0 ? (cells[dayIdx] || "").trim() : undefined,
            });
          }
        } else if (isLegacyXls) {
          const XLSX = await import("xlsx");
          const wb = XLSX.read(await file.arrayBuffer(), { type: "array", raw: false });
          const firstSheet = wb.SheetNames[0];
          const sheet = firstSheet ? wb.Sheets[firstSheet] : null;
          if (!sheet?.["!ref"]) {
            throw new Error("The uploaded Excel file contains no data rows. Please add at least one record with a valid Seller SKU.");
          }
          const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: "" });
          if (rows.length <= 1) {
            throw new Error("The uploaded Excel file contains no data rows. Please add at least one record with a valid Seller SKU.");
          }
          const headers = (rows[0] || []).map((h) => String(h ?? "").toLowerCase().trim());
          const skuIdx = headers.findIndex((h) => h.includes("sku"));
          const urlIdx = headers.findIndex((h) => h.includes("url") || h.includes("link") || h.includes("amazon"));
          const opIdx = headers.findIndex((h) => h.includes("operator"));
          const dayIdx = headers.findIndex((h) => h === "day" || h.includes("day"));
          if (skuIdx === -1) {
            throw new Error(
              "Invalid sheet format: Required 'Seller SKU' column was not found. Please ensure the first row of your Excel sheet contains a 'Seller SKU' header."
            );
          }
          for (let i = 1; i < rows.length; i++) {
            const cells = rows[i] || [];
            if (cells.every((c) => !String(c ?? "").trim())) continue;
            pushValidatedRow({
              rowNumber: i + 1,
              sku: String(cells[skuIdx] ?? "").trim(),
              url: urlIdx >= 0 ? String(cells[urlIdx] ?? "").trim() : undefined,
              rawOperator: opIdx >= 0 ? String(cells[opIdx] ?? "").trim() : undefined,
              rawDay: dayIdx >= 0 ? String(cells[dayIdx] ?? "").trim() : undefined,
            });
          }
        } else {
          const arrayBuffer = await file.arrayBuffer();
          const workbook = new ExcelJS.Workbook();
          await workbook.xlsx.load(arrayBuffer);
          const worksheet = workbook.worksheets[0];

          if (!worksheet || worksheet.rowCount <= 1) {
            throw new Error("The uploaded Excel file contains no data rows. Please add at least one record with a valid Seller SKU.");
          }

          let operatorColIndex = -1;
          let dayColIndex = -1;
          let skuColIndex = -1;
          let urlColIndex = -1;

          const headerRow = worksheet.getRow(1);
          headerRow.eachCell((cell, colNumber) => {
            const val = (cell.text || cell.value?.toString() || "").toLowerCase().trim();
            if (val.includes("operator")) {
              operatorColIndex = colNumber;
            } else if (val === "day" || val.includes("day")) {
              dayColIndex = colNumber;
            } else if (val.includes("sku")) {
              skuColIndex = colNumber;
            } else if (val.includes("url") || val.includes("link") || val.includes("amazon")) {
              urlColIndex = colNumber;
            }
          });

          if (skuColIndex === -1) {
            throw new Error(
              "Invalid sheet format: Required 'Seller SKU' column was not found. Please ensure the first row of your Excel sheet contains a 'Seller SKU' header."
            );
          }

          worksheet.eachRow((row, rowNumber) => {
            if (rowNumber === 1) return;

            let hasAnyVal = false;
            row.eachCell((c) => {
              if (c.value !== null && c.value !== undefined && String(c.value).trim() !== "") {
                hasAnyVal = true;
              }
            });
            if (!hasAnyVal) return;

            const skuCell = row.getCell(skuColIndex);
            const skuText = (skuCell.text || skuCell.value?.toString() || "").trim();

            let urlText: string | undefined = undefined;
            if (urlColIndex > 0) {
              const urlCell = row.getCell(urlColIndex);
              if (urlCell.hyperlink) {
                urlText = urlCell.hyperlink;
              } else if (urlCell.value && typeof urlCell.value === "object" && "hyperlink" in urlCell.value) {
                urlText = (urlCell.value as any).hyperlink;
              } else if (urlCell.text || urlCell.value) {
                urlText = (urlCell.text || urlCell.value?.toString() || "").trim();
              }
            }

            const rawOperator =
              operatorColIndex > 0
                ? (row.getCell(operatorColIndex).text || row.getCell(operatorColIndex).value?.toString() || "").trim()
                : undefined;

            const rawDay =
              dayColIndex > 0
                ? (row.getCell(dayColIndex).text || row.getCell(dayColIndex).value?.toString() || "").trim()
                : undefined;

            pushValidatedRow({
              rowNumber,
              sku: skuText,
              url: urlText,
              rawOperator,
              rawDay,
            });
          });
        }

        if (validationErrors.length > 0) {
          const preview =
            validationErrors.length <= 3
              ? validationErrors.join("\n• ")
              : `${validationErrors.slice(0, 3).join("\n• ")}\n• ...and ${validationErrors.length - 3} more errors.`;
          throw new Error(`Please fix the following errors in your file:\n• ${preview}`);
        }

        if (parsedData.length === 0) {
          throw new Error("No valid data rows found in the uploaded file. Please provide at least one record with a Seller SKU.");
        }

        const res = await fetchWithAuth(`${API_BASE_URL}/amazon-analytics/upload`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ data: parsedData, updateOnly: !isCreateSection }),
        });

        const resData = await res.json();
        if (!res.ok) {
          throw new Error(resData.message || "Failed to upload Product Analytics data");
        }

        return {
          success: true,
          message: resData.message || `Successfully processed ${parsedData.length} Product Analytics record(s).`,
        };
      } catch (err: any) {
        throw new Error(err.message || "Failed to process Product Analytics file.");
      }
    }

    case "purchaseChallan": {
      if (sectionId === "purchase-challan-create") {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetchWithAuth(`${API_BASE_URL}/purchase-challans/import-excel`, {
          method: "POST",
          body: formData,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json?.message || "Failed to import Purchase Challan Excel file.");
        }
        return {
          success: json.success !== false,
          message: json.message || "Purchase challans imported successfully!",
        };
      }
      try {
        const lowerName = file.name.toLowerCase();
        const isCsv = lowerName.endsWith(".csv");
        const isXlsx = lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls");
        if (!isCsv && !isXlsx) {
          const extMatch = file.name.match(/\.[^.]+$/);
          const ext = extMatch ? extMatch[0] : "";
          throw new Error(`Invalid file format '${ext}'. Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.`);
        }

        const rows = await parseFileToRows(file);
        if (rows.length === 0) {
          throw new Error(
            "The uploaded Purchase Challan file contains no data rows. Please ensure your sheet includes headers ('Challan No', 'Particulars [SKU]') and at least one record."
          );
        }

        const hasChallanNoHeader = rows.some((r) =>
          hasRowField(r, "challanno", "challan_no", "challan", "challannumber")
        );
        const hasSkuHeader = rows.some((r) =>
          hasRowField(r, "particularssku", "sku", "particulars[sku]", "productsku", "itemsku", "variantsku", "sellersku")
        );

        if (!hasChallanNoHeader && !hasSkuHeader) {
          throw new Error(
            "Invalid sheet format: Required columns 'Challan No' and 'Particulars [SKU]' were not found. Both 'Challan No' and 'Particulars [SKU]' are mandatory."
          );
        }
        if (!hasChallanNoHeader) {
          throw new Error(
            "Invalid sheet format: Required column 'Challan No' was not found in the header row. Please include 'Challan No' in your sheet."
          );
        }
        if (!hasSkuHeader) {
          throw new Error(
            "Invalid sheet format: Required column 'Particulars [SKU]' was not found in the header row. Please include 'Particulars [SKU]' in your sheet."
          );
        }

        const validationErrors: string[] = [];
        const validRows: Array<{
          rowNum: number;
          challanNo: string;
          sku: string;
          productName?: string;
          orderedQty?: number;
          receivedQty?: number;
          rate?: number;
          poNo?: string;
          recDate?: string;
          remarks?: string;
        }> = [];

        const normalizePurchaseDate = (raw: string): string | null => {
          const val = raw.trim();
          const ymd = val.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
          if (ymd) {
            const [y, m, d] = [Number(ymd[1]), Number(ymd[2]), Number(ymd[3])];
            const dt = new Date(Date.UTC(y, m - 1, d));
            if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) {
              return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            }
            return null;
          }
          const dmy = val.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
          if (dmy) {
            const [d, m, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
            const dt = new Date(Date.UTC(y, m - 1, d));
            if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) {
              return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            }
            return null;
          }
          const mdyShort = val.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
          if (mdyShort) {
            const [m, d, y2] = [Number(mdyShort[1]), Number(mdyShort[2]), Number(mdyShort[3])];
            const y = y2 >= 70 ? 1900 + y2 : 2000 + y2;
            const dt = new Date(Date.UTC(y, m - 1, d));
            if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) {
              return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            }
            return null;
          }
          if (/^\d{4,5}(\.\d+)?$/.test(val)) {
            const serial = Number(val);
            if (serial >= 1 && serial <= 80000) {
              const dt = new Date(Math.round((serial - 25569) * 86400 * 1000));
              if (!Number.isNaN(dt.getTime())) return dt.toISOString().split("T")[0];
            }
            return null;
          }
          if (/^\d{4}-\d{2}-\d{2}T/.test(val)) {
            const dt = new Date(val);
            if (!Number.isNaN(dt.getTime())) return dt.toISOString().split("T")[0];
          }
          return null;
        };

        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const rowNum = i + 2;

          const hasAnyValue = Object.values(r).some(
            (v) => v !== null && v !== undefined && String(v).trim() !== ""
          );
          if (!hasAnyValue) continue;

          const challanNo = getRowVal(r, "challanno", "challan_no", "challan", "challannumber");
          const sku = getRowVal(
            r,
            "particularssku",
            "particulars[sku]",
            "sku",
            "productsku",
            "itemsku",
            "variantsku",
            "sellersku"
          );

          if (!challanNo) {
            validationErrors.push(`Row ${rowNum}: Missing 'Challan No'. 'Challan No' is mandatory for every row.`);
            continue;
          }
          if (!sku) {
            validationErrors.push(
              `Row ${rowNum} (Challan: ${challanNo}): Missing 'Particulars [SKU]'. 'Particulars [SKU]' is mandatory for every row.`
            );
            continue;
          }

          const rawOrdQty = r["ordqty"] ?? r["orderedqty"] ?? r["ord.qty"];
          let orderedQty: number | undefined = undefined;
          if (rawOrdQty !== undefined && String(rawOrdQty).trim() !== "") {
            const parsed = parseNumericValue(rawOrdQty);
            if (parsed === undefined || !Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 0) {
              validationErrors.push(
                `Row ${rowNum} (Challan: ${challanNo}, SKU: ${sku}): Invalid Ord.Qty '${rawOrdQty}'. Must be a non-negative whole number.`
              );
            } else {
              orderedQty = parsed;
            }
          }

          const rawRecQty = r["recqty"] ?? r["receivedqty"] ?? r["rec.qty"] ?? r["quantity"] ?? r["qty"];
          let receivedQty: number | undefined = undefined;
          if (rawRecQty !== undefined && String(rawRecQty).trim() !== "") {
            const parsed = parseNumericValue(rawRecQty);
            if (parsed === undefined || !Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 0) {
              validationErrors.push(
                `Row ${rowNum} (Challan: ${challanNo}, SKU: ${sku}): Invalid Rec.Qty '${rawRecQty}'. Must be a non-negative whole number.`
              );
            } else {
              receivedQty = parsed;
            }
          }

          const rawRate = r["rate"] ?? r["price"] ?? r["cost"];
          let rate: number | undefined = undefined;
          if (rawRate !== undefined && String(rawRate).trim() !== "") {
            const parsed = parseNumericValue(rawRate);
            if (parsed === undefined || !Number.isFinite(parsed) || parsed < 0) {
              validationErrors.push(
                `Row ${rowNum} (Challan: ${challanNo}, SKU: ${sku}): Invalid Rate '${rawRate}'. Rate must be a valid non-negative number.`
              );
            } else {
              rate = parsed;
            }
          }

          const rawRecDate = getRowVal(r, "recdate", "rec.date", "receiveddate", "challandate", "date");
          let normalizedRecDate: string | undefined = undefined;
          if (rawRecDate) {
            const parsedDate = normalizePurchaseDate(rawRecDate);
            if (!parsedDate) {
              validationErrors.push(
                `Row ${rowNum} (Challan: ${challanNo}, SKU: ${sku}): Invalid Rec.Date '${rawRecDate}'. Expected a valid date (YYYY-MM-DD or DD-MM-YYYY).`
              );
            } else {
              normalizedRecDate = parsedDate;
            }
          }

          validRows.push({
            rowNum,
            challanNo,
            sku,
            productName:
              getRowVal(r, "particularsname", "particulars[name]", "productname", "name", "itemname") || undefined,
            orderedQty,
            receivedQty,
            rate,
            poNo: getRowVal(r, "pono", "po_no", "po"),
            recDate: normalizedRecDate,
            remarks: getRowVal(r, "remarks", "remark"),
          });
        }

        if (validationErrors.length > 0) {
          const preview =
            validationErrors.length <= 4
              ? validationErrors.join("\n• ")
              : `${validationErrors.slice(0, 4).join("\n• ")}\n• ...and ${validationErrors.length - 4} more error(s).`;
          throw new Error(`Please fix the following error(s) in your Purchase Challan file:\n• ${preview}`);
        }

        if (validRows.length === 0) {
          throw new Error(
            "No valid data rows found in the uploaded file. Please provide at least one record with 'Challan No' and 'Particulars [SKU]'."
          );
        }

        const existingChallans = await fetchAllPurchaseChallansForExcel();

        const grouped = new Map<string, { challanNo: string; rows: typeof validRows }>();
        for (const r of validRows) {
          const key = r.challanNo.trim().toLowerCase();
          if (!grouped.has(key)) {
            grouped.set(key, { challanNo: r.challanNo.trim(), rows: [] });
          }
          grouped.get(key)!.rows.push(r);
        }

        const existingByChallanNo = new Map<string, any>();
        existingChallans.forEach((c) => {
          const key = String(c.challanNo || "").trim().toLowerCase();
          if (key) existingByChallanNo.set(key, c);
        });

        const missingChallans: string[] = [];
        const missingPairs: string[] = [];
        for (const [key, { challanNo: chNo, rows: groupRows }] of grouped.entries()) {
          const existing = existingByChallanNo.get(key);
          if (!existing) {
            missingChallans.push(chNo);
            continue;
          }
          const existingItems: any[] = existing.items || [];
          for (const r of groupRows) {
            const hasSku = existingItems.some(
              (it) => String(it.sku || "").trim().toLowerCase() === r.sku.toLowerCase()
            );
            if (!hasSku) {
              missingPairs.push(`${chNo} / ${r.sku}`);
            }
          }
        }

        if (missingChallans.length > 0) {
          const preview = missingChallans.slice(0, 3).join(", ");
          const suffix = missingChallans.length > 3 ? ` (+${missingChallans.length - 3} more)` : "";
          throw new Error(
            `Purchase Challan(s) [${preview}${suffix}] do not exist in your database. Update mode can only modify existing challans.`
          );
        }
        if (missingPairs.length > 0) {
          const preview = missingPairs.slice(0, 3).join(", ");
          const suffix = missingPairs.length > 3 ? ` (+${missingPairs.length - 3} more)` : "";
          throw new Error(
            `Item(s) [${preview}${suffix}] were not found in the corresponding existing Purchase Challan(s). Update mode can only modify existing items.`
          );
        }

        const createdCount = 0;
        let updatedCount = 0;
        const opErrors: string[] = [];
        const pcTasks: Array<() => Promise<void>> = [];

        for (const [key, { challanNo: chNo, rows: groupRows }] of grouped.entries()) {
          const existing = existingByChallanNo.get(key)!;
          pcTasks.push(async () => {
            try {
              const existingItems: any[] = [...(existing.items || [])];
              groupRows.forEach((r) => {
                const itemIdx = existingItems.findIndex(
                  (it) => String(it.sku || "").trim().toLowerCase() === r.sku.toLowerCase()
                );
                if (itemIdx >= 0) {
                  const prev = existingItems[itemIdx];
                  const nextOrdQty = r.orderedQty ?? prev.orderedQty ?? 0;
                  const nextRecQty = r.receivedQty ?? prev.receivedQty ?? 1;
                  const nextRate = r.rate ?? prev.rate ?? 0;
                  existingItems[itemIdx] = {
                    ...prev,
                    sku: prev.sku || r.sku,
                    name: r.productName || prev.name || r.sku,
                    orderedQty: nextOrdQty,
                    receivedQty: nextRecQty,
                    rate: nextRate,
                    amount: nextRecQty * nextRate,
                    poNo: r.poNo ?? prev.poNo,
                    receivedDate: r.recDate ?? prev.receivedDate,
                    remarks: r.remarks ?? prev.remarks,
                    printBarcode: prev.printBarcode ?? true,
                  };
                }
              });

              await purchaseChallanService.updateChallan(existing.id, {
                items: existingItems,
              });
              updatedCount++;
            } catch (err: any) {
              opErrors.push(`Challan ${chNo}: ${err.message}`);
            }
          });
        }

        await runConcurrent(pcTasks, 10);

        if (opErrors.length > 0) {
          throw new Error(`Failed to process Purchase Challan file: ${opErrors.slice(0, 3).join(" | ")}`);
        }

        return {
          success: true,
          message: `Successfully processed Purchase Challans: ${createdCount} created, ${updatedCount} updated.`,
        };
      } catch (err: any) {
        throw new Error(err.message || "Failed to process Purchase Challan file.");
      }
    }

    case "salesChallan": {
      if (sectionId === "sales-challan-create") {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetchWithAuth(`${API_BASE_URL}/sales-challans/import-excel`, {
          method: "POST",
          body: formData,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json?.message || "Failed to import Sales Challan Excel file.");
        }
        return {
          success: json.success !== false,
          message: json.message || "Sales challans imported successfully!",
        };
      }
      try {
        const lowerName = file.name.toLowerCase();
        const isCsv = lowerName.endsWith(".csv");
        const isXlsx = lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls");
        if (!isCsv && !isXlsx) {
          const extMatch = file.name.match(/\.[^.]+$/);
          const ext = extMatch ? extMatch[0] : "";
          throw new Error(`Invalid file format '${ext}'. Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.`);
        }

        const rows = await parseFileToRows(file);
        if (rows.length === 0) {
          throw new Error(
            "The uploaded Sales Challan file contains no data rows. Please ensure your sheet includes headers ('Particulars [SKU]') and at least one record."
          );
        }

        const hasSkuHeader = rows.some((r) =>
          hasRowField(r, "particularssku", "sku", "particulars[sku]", "productsku", "itemsku", "variantsku", "sellersku")
        );

        if (!hasSkuHeader) {
          throw new Error(
            "Invalid sheet format: Required column 'Particulars [SKU]' was not found in the header row. Please include 'Particulars [SKU]' in your sheet."
          );
        }

        const validationErrors: string[] = [];
        const validRows: Array<{
          rowNum: number;
          challanNo?: string;
          sku: string;
          productName?: string;
          quantity?: number;
          rate?: number;
          disDate?: string;
          subCn?: string;
          remarks?: string;
        }> = [];

        const normalizeSalesDate = (raw: string): string | null => {
          const val = raw.trim();
          const ymd = val.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
          if (ymd) {
            const [y, m, d] = [Number(ymd[1]), Number(ymd[2]), Number(ymd[3])];
            const dt = new Date(Date.UTC(y, m - 1, d));
            if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) {
              return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            }
            return null;
          }
          const dmy = val.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
          if (dmy) {
            const [d, m, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
            const dt = new Date(Date.UTC(y, m - 1, d));
            if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) {
              return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            }
            return null;
          }
          const mdyShort = val.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
          if (mdyShort) {
            const [m, d, y2] = [Number(mdyShort[1]), Number(mdyShort[2]), Number(mdyShort[3])];
            const y = y2 >= 70 ? 1900 + y2 : 2000 + y2;
            const dt = new Date(Date.UTC(y, m - 1, d));
            if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) {
              return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            }
            return null;
          }
          if (/^\d{4,5}(\.\d+)?$/.test(val)) {
            const serial = Number(val);
            if (serial >= 1 && serial <= 80000) {
              const dt = new Date(Math.round((serial - 25569) * 86400 * 1000));
              if (!Number.isNaN(dt.getTime())) return dt.toISOString().split("T")[0];
            }
            return null;
          }
          if (/^\d{4}-\d{2}-\d{2}T/.test(val)) {
            const dt = new Date(val);
            if (!Number.isNaN(dt.getTime())) return dt.toISOString().split("T")[0];
          }
          return null;
        };

        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const rowNum = i + 2;

          const hasAnyValue = Object.values(r).some(
            (v) => v !== null && v !== undefined && String(v).trim() !== ""
          );
          if (!hasAnyValue) continue;

          const sku = getRowVal(
            r,
            "particularssku",
            "particulars[sku]",
            "sku",
            "productsku",
            "itemsku",
            "variantsku",
            "sellersku"
          );

          if (!sku) {
            validationErrors.push(
              `Row ${rowNum}: Missing 'Particulars [SKU]'. 'Particulars [SKU]' is mandatory for every row.`
            );
            continue;
          }

          const challanNo = getRowVal(r, "challanno", "challan_no", "challan", "challannumber");

          const rawQty = r["quantity"] ?? r["qty"];
          let quantity: number | undefined = undefined;
          if (rawQty !== undefined && String(rawQty).trim() !== "") {
            const parsed = parseNumericValue(rawQty);
            if (parsed === undefined || !Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) {
              validationErrors.push(
                `Row ${rowNum} (SKU: ${sku}): Invalid Quantity '${rawQty}'. Quantity must be a positive whole number.`
              );
            } else {
              quantity = parsed;
            }
          }

          const rawRate = r["rate"] ?? r["price"] ?? r["salesrate"];
          let rate: number | undefined = undefined;
          if (rawRate !== undefined && String(rawRate).trim() !== "") {
            const parsed = parseNumericValue(rawRate);
            if (parsed === undefined || !Number.isFinite(parsed) || parsed < 0) {
              validationErrors.push(
                `Row ${rowNum} (SKU: ${sku}): Invalid Rate '${rawRate}'. Rate must be a valid non-negative number.`
              );
            } else {
              rate = parsed;
            }
          }

          const rawDisDate = getRowVal(r, "disdate", "dispatchdate", "dis.date", "challandate", "date");
          let normalizedDisDate: string | undefined = undefined;
          if (rawDisDate) {
            const parsedDate = normalizeSalesDate(rawDisDate);
            if (!parsedDate) {
              validationErrors.push(
                `Row ${rowNum} (SKU: ${sku}): Invalid Dis.Date '${rawDisDate}'. Expected a valid date (YYYY-MM-DD or DD-MM-YYYY).`
              );
            } else {
              normalizedDisDate = parsedDate;
            }
          }

          validRows.push({
            rowNum,
            challanNo: challanNo || undefined,
            sku,
            productName:
              getRowVal(r, "particularsname", "particulars[name]", "productname", "name", "itemname") || undefined,
            quantity,
            rate,
            disDate: normalizedDisDate,
            subCn: getRowVal(r, "subcn", "sub_cn", "sub c.n"),
            remarks: getRowVal(r, "remarks", "remark"),
          });
        }

        if (validationErrors.length > 0) {
          const preview =
            validationErrors.length <= 4
              ? validationErrors.join("\n• ")
              : `${validationErrors.slice(0, 4).join("\n• ")}\n• ...and ${validationErrors.length - 4} more error(s).`;
          throw new Error(`Please fix the following error(s) in your Sales Challan file:\n• ${preview}`);
        }

        if (validRows.length === 0) {
          throw new Error(
            "No valid data rows found in the uploaded file. Please provide at least one record with 'Particulars [SKU]'."
          );
        }

        const existingChallans = await fetchAllSalesChallansForExcel();

        let createdCount = 0;
        let updatedCount = 0;
        const opErrors: string[] = [];

        const hasExplicitChallanNo = validRows.some((r) => Boolean(r.challanNo));

        if (hasExplicitChallanNo) {
          const grouped = new Map<string, typeof validRows>();
          for (const r of validRows) {
            const cNo = r.challanNo || "SC-DEFAULT";
            if (!grouped.has(cNo)) grouped.set(cNo, []);
            grouped.get(cNo)!.push(r);
          }

          const missingChallans: string[] = [];
          for (const chNo of grouped.keys()) {
            const exists = existingChallans.some(
              (c) => String(c.challanNo || "").trim().toLowerCase() === chNo.toLowerCase()
            );
            if (!exists) missingChallans.push(chNo);
          }
          if (missingChallans.length > 0) {
            const preview = missingChallans.slice(0, 3).join(", ");
            const suffix = missingChallans.length > 3 ? ` (+${missingChallans.length - 3} more)` : "";
            throw new Error(
              `Sales Challan(s) [${preview}${suffix}] do not exist in your database. Update mode can only modify existing challans.`
            );
          }

          const scTasks: Array<() => Promise<void>> = [];
          for (const [chNo, groupRows] of grouped.entries()) {
            const existing = existingChallans.find(
              (c) => String(c.challanNo || "").trim().toLowerCase() === chNo.toLowerCase()
            )!;

            scTasks.push(async () => {
              try {
                const existingItems: any[] = [...(existing.items || [])];
                groupRows.forEach((r) => {
                  const itemIdx = existingItems.findIndex(
                    (it) => String(it.sku || "").trim().toLowerCase() === r.sku.toLowerCase()
                  );
                  const prev = itemIdx >= 0 ? existingItems[itemIdx] : undefined;
                  const nextQty = r.quantity ?? prev?.quantity ?? 1;
                  const nextRate = r.rate ?? prev?.rate ?? 0;
                  const updatedItem = {
                    sku: prev?.sku || r.sku,
                    name: r.productName || prev?.name || r.sku,
                    deliveredQty: nextQty,
                    quantity: nextQty,
                    rate: nextRate,
                    amount: nextQty * nextRate,
                    dispatchDate: r.disDate ?? prev?.dispatchDate,
                    subCn: r.subCn ?? prev?.subCn,
                    remarks: r.remarks ?? prev?.remarks,
                    printBarcode: prev?.printBarcode ?? true,
                  };
                  if (itemIdx >= 0) {
                    existingItems[itemIdx] = { ...existingItems[itemIdx], ...updatedItem };
                  } else {
                    existingItems.push({ itemNo: existingItems.length + 1, ...updatedItem });
                  }
                });

                await challanService.updateChallan(existing.id, {
                  items: existingItems,
                });
                updatedCount++;
              } catch (err: any) {
                opErrors.push(`Challan ${chNo}: ${err.message}`);
              }
            });
          }
          await runConcurrent(scTasks, 10);
        } else {
          // Match 7-column update rows strictly to existing challans containing each Particulars [SKU]
          const skuOccurrenceCursor = new Map<string, number>();
          const missingSkus: string[] = [];
          const updatesByChallan = new Map<string, { challan: any; rows: typeof validRows }>();

          for (const r of validRows) {
            const skuKey = r.sku.toLowerCase();
            const matchingChallans = existingChallans.filter((c) =>
              (c.items || []).some(
                (it: any) => String(it.sku || "").trim().toLowerCase() === skuKey
              )
            );

            if (matchingChallans.length === 0) {
              if (!missingSkus.some((s) => s.toLowerCase() === skuKey)) {
                missingSkus.push(r.sku);
              }
              continue;
            }

            const cursor = skuOccurrenceCursor.get(skuKey) || 0;
            const targetChallan = matchingChallans[cursor % matchingChallans.length];
            skuOccurrenceCursor.set(skuKey, cursor + 1);

            if (!updatesByChallan.has(targetChallan.id)) {
              updatesByChallan.set(targetChallan.id, { challan: targetChallan, rows: [] });
            }
            updatesByChallan.get(targetChallan.id)!.rows.push(r);
          }

          if (missingSkus.length > 0) {
            const preview = missingSkus.slice(0, 3).join(", ");
            const suffix = missingSkus.length > 3 ? ` (+${missingSkus.length - 3} more)` : "";
            throw new Error(
              `Particulars [SKU] [${preview}${suffix}] were not found in any existing Sales Challan. Update mode can only modify existing records.`
            );
          }

          const scUpdateTasks: Array<() => Promise<void>> = [];
          for (const { challan: matchedChallan, rows: chRows } of updatesByChallan.values()) {
            scUpdateTasks.push(async () => {
              try {
                const existingItems = [...(matchedChallan.items || [])];
                let changed = 0;
                for (const r of chRows) {
                  const itemIdx = existingItems.findIndex(
                    (it: any) => String(it.sku || "").trim().toLowerCase() === r.sku.toLowerCase()
                  );
                  if (itemIdx >= 0) {
                    const prev = existingItems[itemIdx];
                    const nextQty = r.quantity ?? prev.quantity ?? 1;
                    const nextRate = r.rate ?? prev.rate ?? 0;
                    existingItems[itemIdx] = {
                      ...prev,
                      sku: prev.sku || r.sku,
                      name: r.productName || prev.name || r.sku,
                      deliveredQty: nextQty,
                      quantity: nextQty,
                      rate: nextRate,
                      amount: nextQty * nextRate,
                      dispatchDate: r.disDate ?? prev.dispatchDate,
                      subCn: r.subCn ?? prev.subCn,
                      remarks: r.remarks ?? prev.remarks,
                    };
                    changed++;
                  }
                }
                if (changed > 0) {
                  await challanService.updateChallan(matchedChallan.id, {
                    items: existingItems,
                  });
                  updatedCount += changed;
                }
              } catch (err: any) {
                opErrors.push(`Challan ${matchedChallan.challanNo || matchedChallan.id}: ${err.message}`);
              }
            });
          }
          await runConcurrent(scUpdateTasks, 10);
        }

        if (opErrors.length > 0) {
          throw new Error(`Failed to process Sales Challan file: ${opErrors.slice(0, 3).join(" | ")}`);
        }

        return {
          success: true,
          message: `Successfully processed Sales Challans: ${createdCount} created, ${updatedCount} updated.`,
        };
      } catch (err: any) {
        throw new Error(err.message || "Failed to process Sales Challan file.");
      }
    }

    default:
      return { success: true, message: "File uploaded successfully." };
  }
}
