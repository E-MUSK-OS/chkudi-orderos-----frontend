import * as XLSX from "xlsx";

export const REQUIRED_SPREADSHEET_HEADERS = [
  "Warehouse Code",
  "Ship To Name",
  "Ship To State",
  "Phone Number",
  "SKU",
  "Order Place Date",
  "Order ID",
];

export interface ParsedSpreadsheetMeta {
  fileName: string;
  fileSize: number;
  sheetName: string;
  rowCount: number;
  headers: string[];
  missingHeaders: string[];
  rows: Record<string, unknown>[];
}

export function isSupportedSpreadsheetFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return (
    lower.endsWith(".xlsx") ||
    lower.endsWith(".xls") ||
    lower.endsWith(".xlsm") ||
    lower.endsWith(".xlsb") ||
    lower.endsWith(".ods") ||
    lower.endsWith(".csv")
  );
}

export async function parseSpreadsheetMeta(
  file: File
): Promise<ParsedSpreadsheetMeta> {
  if (!isSupportedSpreadsheetFile(file)) {
    throw new Error(
      `Unsupported file "${file.name}". Only .xlsx, .xls, and .csv files are allowed.`
    );
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];

  if (!sheetName) {
    throw new Error(`File "${file.name}" contains no worksheets.`);
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });

  if (rows.length === 0) {
    throw new Error(`File "${file.name}" has no data rows.`);
  }

  const headers = Object.keys(rows[0] || {});
  const missingHeaders = REQUIRED_SPREADSHEET_HEADERS.filter(
    (reqHeader) => !headers.includes(reqHeader)
  );

  return {
    fileName: file.name,
    fileSize: file.size,
    sheetName,
    rowCount: rows.length,
    headers,
    missingHeaders,
    rows,
  };
}
