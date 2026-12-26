import { PROFILE_SECTIONS, type ProfileKey } from "../constants/uploadExcel.constants";
import { BLANK_LEDGER_HEADERS } from "@/components/Dashboard/Settings/ManageCompany/LedgerBook/utils/excelTemplate";
import { BLANK_ATTENDANCE_HEADERS } from "@/components/Dashboard/Settings/ManageCompany/SalariedEmployee/utils/attendanceTemplate";

const idColumnMap: Record<ProfileKey, { header: string; key: string; width: number }> = {
  product: { header: "SKU*", key: "sku", width: 25 },
  material: { header: "Material SKU*", key: "sku", width: 25 },
  company: { header: "Company Code*", key: "companyCode", width: 20 },
  ledger: { header: "Ledger Name*", key: "ledgerName", width: 25 },
  employee: { header: "Employee ID*", key: "employeeId", width: 20 },
  salaried: { header: "Employee ID*", key: "employeeId", width: 20 },
  productAnalytics: { header: "Seller SKU*", key: "sku", width: 25 },
  purchaseChallan: { header: "Challan No*", key: "challanNo", width: 20 },
  salesChallan: { header: "Particulars [SKU]*", key: "sku", width: 22 },
};

export function getUpdateIdColumn(profile: ProfileKey, sectionId: string) {
  return sectionId === "product-sku-details"
    ? { header: "Master SKU", key: "master_sku", width: 25 }
    : idColumnMap[profile];
}

function normalizeHeader(header: string) {
  return header.trim().replace(/\*$/, "").trim().replace(/\s+/g, " ").toLowerCase();
}

const COMPANY_BLANK_HEADERS = [
  "Company Code*",
  "Company Name*",
  "Owner Name*",
  "GST Number*",
  "PAN Number",
  "Email",
  "Phone",
  "Address Line 1",
  "City",
  "State",
  "Pincode",
  "Bank Name",
  "Account Number",
  "IFSC Code",
];

const ALL_COMPANY_HEADERS = COMPANY_BLANK_HEADERS.map(normalizeHeader);

const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PINCODE_REGEX = /^[1-9][0-9]{5}$/;
const PHONE_REGEX = /^\+?[0-9]{10,15}$/;
const ACCOUNT_REGEX = /^[0-9]{6,20}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function validateCompanyCreateFile(file: File) {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", raw: false });
  const firstName = workbook.SheetNames[0];
  const sheet = firstName ? workbook.Sheets[firstName] : null;
  if (!sheet?.["!ref"]) {
    throw new Error("The upload needs a header row and at least one data row matching the Blank Template.");
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: "" });
  if (rows.length < 2) {
    throw new Error("The upload needs a header row and at least one data row matching the Blank Template.");
  }

  const allowed = new Set(COMPANY_BLANK_HEADERS.map(normalizeHeader));
  const headers = rows[0] || [];
  const used = new Set<number>();
  for (const row of rows) {
    row.forEach((cell, index) => {
      if (String(cell ?? "").trim()) used.add(index);
    });
  }

  const colIndexByKey = new Map<string, number>();
  const invalid: string[] = [];
  for (const index of [...used].sort((a, b) => a - b)) {
    const label = String(headers[index] ?? "").trim();
    const key = normalizeHeader(label);
    if (!key) invalid.push(`unnamed column ${index + 1}`);
    else if (!allowed.has(key)) invalid.push(label);
    else if (colIndexByKey.has(key)) invalid.push(`${label} (duplicate)`);
    else colIndexByKey.set(key, index);
  }

  if (invalid.length) {
    throw new Error(
      `Invalid columns for Company Profile upload: ${invalid.join(", ")}. Please use the Blank Template format.`
    );
  }

  const missingHeaders = ALL_COMPANY_HEADERS.filter((req) => !colIndexByKey.has(req));
  if (missingHeaders.length) {
    const labels = missingHeaders.map(
      (req) => COMPANY_BLANK_HEADERS.find((h) => normalizeHeader(h) === req) || req
    );
    throw new Error(`Missing column(s): ${labels.join(", ")}. Please use the exact Blank Template format.`);
  }

  const getCell = (row: unknown[], key: string) => {
    const idx = colIndexByKey.get(key);
    return idx === undefined ? "" : String(row[idx] ?? "").trim();
  };

  const rowErrors: string[] = [];
  let dataRowCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const hasData = [...colIndexByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
    if (!hasData) continue;
    dataRowCount++;

    const rowNum = i + 1;
    const issues: string[] = [];
    const companyCode = getCell(row, "company code");
    const companyName = getCell(row, "company name");
    const ownerName = getCell(row, "owner name");
    const gstNumber = getCell(row, "gst number").toUpperCase();
    const panNumber = getCell(row, "pan number").toUpperCase();
    const email = getCell(row, "email");
    const phone = getCell(row, "phone");
    const pincode = getCell(row, "pincode");
    const accountNumber = getCell(row, "account number");
    const ifscCode = getCell(row, "ifsc code").toUpperCase();

    if (!companyName) issues.push("Company Name is required");
    if (!ownerName) issues.push("Owner Name is required");
    if (!gstNumber || !GST_REGEX.test(gstNumber)) {
      issues.push("GST Number must be a valid 15-character GSTIN (e.g. 24AAACA1234A1Z5)");
    }
    if (panNumber && !PAN_REGEX.test(panNumber)) {
      issues.push("PAN Number must be a valid 10-character PAN (e.g. AAACA1234A)");
    }
    if (email && !EMAIL_REGEX.test(email)) {
      issues.push("Email must be a valid email address");
    }
    if (phone && !PHONE_REGEX.test(phone)) {
      issues.push("Phone must be 10 to 15 digits");
    }
    if (pincode && !PINCODE_REGEX.test(pincode)) {
      issues.push("Pincode must be a valid 6-digit Indian pincode");
    }
    if (accountNumber && !ACCOUNT_REGEX.test(accountNumber)) {
      issues.push("Account Number must be 6 to 20 digits");
    }
    if (ifscCode && !IFSC_REGEX.test(ifscCode)) {
      issues.push("IFSC Code must be a valid 11-character IFSC (e.g. HDFC0000123)");
    }

    if (issues.length) {
      rowErrors.push(`Row ${rowNum}: ${issues.join("; ")}`);
    }
  }

  if (dataRowCount === 0) {
    throw new Error("No data rows found in the uploaded company file.");
  }

  if (rowErrors.length) {
    const preview = rowErrors.slice(0, 5).join(" | ");
    const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
    throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
  }
}

const AADHAR_REGEX = /^[0-9]{12}$/;

const EMPLOYEE_BLANK_HEADERS = [
  "Employee ID*",
  "Machine Code",
  "Full Name*",
  "Gender",
  "Department",
  "Designation",
  "Mobile No*",
  "Email",
  "Aadhar No",
  "PAN No",
  "Bank Name",
  "Account Number",
  "IFSC Code",
];

const PRODUCT_BLANK_HEADERS = [
  "SKU*",
  "Variant SKU*",
  "Master SKU*",
  "Product Name*",
  "Marketplace",
  "Category*",
  "Sub Category",
  "Brand Name",
  "Reference Party",
  "Unit",
  "Color",
  "Size",
  "Gender",
  "HSN Code",
  "GST %",
  "Description",
  "Cost",
  "Dealer Rate",
  "Retail Rate",
  "MRP*",
  "Warehouse",
  "Opening Stock",
  "Minimum Stock",
  "Re-Order Level Stock",
  "Product Points",
  "Is Paired",
  "Availability",
  "Rack Address",
  "ASIN",
  "FSN Code",
  "Myntra SKU",
  "Active",
];

const MATERIAL_BLANK_HEADERS = [
  "Material SKU*",
  "Master SKU*",
  "Material Name*",
  "Category*",
  "Sub Category",
  "Brand",
  "Unit",
  "Width",
  "GSM",
  "HSN Code",
  "GST %",
  "Material Cost",
  "Sales Rate",
  "Opening Stock",
  "Opening Rate",
  "Rack Address",
];

const PRODUCT_ANALYTICS_BLANK_HEADERS = [
  "Operator Name",
  "Day",
  "Seller SKU",
  "Amazon Product URL",
];

const PURCHASE_CHALLAN_BLANK_HEADERS = [
  "Particulars [SKU]",
  "Particulars [Name]",
  "Ord.Qty",
  "Rec.Qty",
  "Rate",
  "PO No",
  "Challan No",
  "Rec.Date",
  "Remarks",
];

const SALES_CHALLAN_BLANK_HEADERS = [
  "Particulars [SKU]",
  "Particulars [Name]",
  "Quantity",
  "Rate",
  "Dis.Date",
  "Sub C.N",
  "Remarks",
];

const VALID_DAYS = new Set([
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
]);

async function validateStrictCreateTemplate(
  file: File,
  {
    blankHeaders,
    profileLabel,
    validateRow,
  }: {
    blankHeaders: string[];
    profileLabel: string;
    validateRow: (getCell: (key: string) => string) => string[];
  }
) {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", raw: false });
  const firstName = workbook.SheetNames[0];
  const sheet = firstName ? workbook.Sheets[firstName] : null;
  if (!sheet?.["!ref"]) {
    throw new Error("The upload needs a header row and at least one data row matching the Blank Template.");
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: "" });
  if (rows.length < 2) {
    throw new Error("The upload needs a header row and at least one data row matching the Blank Template.");
  }

  const allowed = new Set(blankHeaders.map(normalizeHeader));
  const headers = rows[0] || [];
  const used = new Set<number>();
  for (const row of rows) {
    row.forEach((cell, index) => {
      if (String(cell ?? "").trim()) used.add(index);
    });
  }

  const colIndexByKey = new Map<string, number>();
  const invalid: string[] = [];
  for (const index of [...used].sort((a, b) => a - b)) {
    const label = String(headers[index] ?? "").trim();
    const key = normalizeHeader(label);
    if (!key) invalid.push(`unnamed column ${index + 1}`);
    else if (!allowed.has(key)) invalid.push(label);
    else if (colIndexByKey.has(key)) invalid.push(`${label} (duplicate)`);
    else colIndexByKey.set(key, index);
  }

  if (invalid.length) {
    throw new Error(
      `Invalid columns for ${profileLabel} upload: ${invalid.join(", ")}. Please use the Blank Template format.`
    );
  }

  const missingHeaders = blankHeaders.filter((h) => !colIndexByKey.has(normalizeHeader(h)));
  if (missingHeaders.length) {
    throw new Error(
      `Missing column(s): ${missingHeaders.join(", ")}. Please use the exact Blank Template format.`
    );
  }

  const rowErrors: string[] = [];
  let dataRowCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const hasData = [...colIndexByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
    if (!hasData) continue;
    dataRowCount++;

    const getCell = (key: string) => {
      const idx = colIndexByKey.get(key);
      return idx === undefined ? "" : String(row[idx] ?? "").trim();
    };
    const issues = validateRow(getCell);
    if (issues.length) {
      rowErrors.push(`Row ${i + 1}: ${issues.join("; ")}`);
    }
  }

  if (dataRowCount === 0) {
    throw new Error(`No data rows found in the uploaded ${profileLabel} file.`);
  }

  if (rowErrors.length) {
    const preview = rowErrors.slice(0, 5).join(" | ");
    const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
    throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
  }
}

async function validateLedgerCreateFile(file: File) {
  await validateStrictCreateTemplate(file, {
    blankHeaders: BLANK_LEDGER_HEADERS,
    profileLabel: "Ledger Book",
    validateRow: (getCell) => {
      const issues: string[] = [];
      if (!getCell("ledger name")) issues.push("Ledger Name is required");
      if (!getCell("account head")) issues.push("Account Head is required");
      const ob = getCell("opening balance");
      if (!ob || Number.isNaN(Number(ob))) issues.push("Opening Balance must be a valid number");
      const cd = getCell("credit/debit").toLowerCase();
      if (cd && !["credit", "debit", "cr", "dr"].includes(cd)) issues.push("Credit/Debit must be Credit or Debit");
      const email = getCell("email");
      if (email && !EMAIL_REGEX.test(email)) issues.push("Email must be a valid email address");
      const bp = getCell("billing pincode");
      if (bp && !PINCODE_REGEX.test(bp)) issues.push("Billing Pincode must be a valid 6-digit Indian pincode");
      const sp = getCell("shipping pincode");
      if (sp && !PINCODE_REGEX.test(sp)) issues.push("Shipping Pincode must be a valid 6-digit Indian pincode");
      const bc = getCell("billing contact no.");
      if (bc && !PHONE_REGEX.test(bc)) issues.push("Billing Contact No. must be 10 to 15 digits");
      const sc = getCell("shipping contact no.");
      if (sc && !PHONE_REGEX.test(sc)) issues.push("Shipping Contact No. must be 10 to 15 digits");
      const gst = getCell("gst no").toUpperCase();
      if (gst && !GST_REGEX.test(gst)) issues.push("GST No must be a valid 15-character GSTIN");
      const pan = getCell("pan number").toUpperCase();
      if (pan && !PAN_REGEX.test(pan)) issues.push("PAN Number must be a valid 10-character PAN");
      const acc = getCell("account no");
      if (acc && !ACCOUNT_REGEX.test(acc)) issues.push("Account No must be 6 to 20 digits");
      const ifsc = getCell("ifsc code").toUpperCase();
      if (ifsc && !IFSC_REGEX.test(ifsc)) issues.push("IFSC Code must be a valid 11-character IFSC");
      const cdl = getCell("credit debit limit");
      if (cdl && Number.isNaN(Number(cdl))) issues.push("Credit Debit Limit must be a valid number");
      const bdd = getCell("bill due days");
      if (bdd && (Number.isNaN(Number(bdd)) || Number(bdd) < 0)) issues.push("Bill Due Days must be a non-negative number");
      return issues;
    },
  });
}

async function validateEmployeeCreateFile(file: File) {
  await validateStrictCreateTemplate(file, {
    blankHeaders: EMPLOYEE_BLANK_HEADERS,
    profileLabel: "Employee Profile",
    validateRow: (getCell) => {
      const issues: string[] = [];
      const empId = getCell("employee id");
      if (empId.length > 50) issues.push("Employee ID must be at most 50 characters");
      if (!getCell("full name")) issues.push("Full Name is required");
      const mobile = getCell("mobile no");
      if (!mobile || !PHONE_REGEX.test(mobile)) issues.push("Mobile No must be 10 to 15 digits");
      const email = getCell("email");
      if (email && !EMAIL_REGEX.test(email)) issues.push("Email must be a valid email address");
      const aadhar = getCell("aadhar no");
      if (aadhar && !AADHAR_REGEX.test(aadhar)) issues.push("Aadhar No must be a valid 12-digit number");
      const pan = getCell("pan no").toUpperCase();
      if (pan && !PAN_REGEX.test(pan)) issues.push("PAN No must be a valid 10-character PAN");
      const acc = getCell("account number");
      if (acc && !ACCOUNT_REGEX.test(acc)) issues.push("Account Number must be 6 to 20 digits");
      const ifsc = getCell("ifsc code").toUpperCase();
      if (ifsc && !IFSC_REGEX.test(ifsc)) issues.push("IFSC Code must be a valid 11-character IFSC");
      return issues;
    },
  });
}

async function validateSalariedCreateFile(file: File) {
  await validateStrictCreateTemplate(file, {
    blankHeaders: BLANK_ATTENDANCE_HEADERS,
    profileLabel: "Salaried Profile",
    validateRow: (getCell) => {
      const issues: string[] = [];
      if (!getCell("employee id")) issues.push("Employee ID is required");
      if (!getCell("employee name")) issues.push("Employee Name is required");
      if (!getCell("month")) issues.push("Month is required");
      const absent = getCell("absent hours");
      if (!absent || !Number.isFinite(Number(absent)) || Number(absent) < 0) {
        issues.push("Absent Hours must be a non-negative number");
      }
      const overtime = getCell("overtime hours");
      if (!overtime || !Number.isFinite(Number(overtime)) || Number(overtime) < 0) {
        issues.push("Overtime Hours must be a non-negative number");
      }
      return issues;
    },
  });
}

async function validateProductCreateFile(file: File) {
  await validateStrictCreateTemplate(file, {
    blankHeaders: PRODUCT_BLANK_HEADERS,
    profileLabel: "Product Profile",
    validateRow: (getCell) => {
      const issues: string[] = [];
      if (!getCell("sku")) issues.push("SKU is required");
      if (!getCell("variant sku")) issues.push("Variant SKU is required");
      if (!getCell("master sku")) issues.push("Master SKU is required");
      if (!getCell("product name")) issues.push("Product Name is required");
      if (!getCell("category")) issues.push("Category is required");
      const mrp = getCell("mrp");
      const mrpNum = Number(mrp);
      if (!mrp || !Number.isFinite(mrpNum) || mrpNum < 0) issues.push("MRP must be a non-negative number");
      for (const numCol of ["gst %", "cost", "dealer rate", "retail rate", "opening stock", "minimum stock", "re-order level stock", "product points"]) {
        const val = getCell(numCol);
        if (val) {
          const num = Number(val);
          if (!Number.isFinite(num) || num < 0) {
            issues.push(`${numCol} must be a non-negative number`);
          } else if (["opening stock", "minimum stock", "re-order level stock"].includes(numCol) && !Number.isInteger(num)) {
            issues.push(`${numCol} must be a whole number`);
          }
        }
      }
      return issues;
    },
  });
}

async function validateMaterialCreateFile(file: File) {
  await validateStrictCreateTemplate(file, {
    blankHeaders: MATERIAL_BLANK_HEADERS,
    profileLabel: "Material Profile",
    validateRow: (getCell) => {
      const issues: string[] = [];
      if (!getCell("material sku")) issues.push("Material SKU is required");
      if (!getCell("master sku")) issues.push("Master SKU is required");
      if (!getCell("material name")) issues.push("Material Name is required");
      if (!getCell("category")) issues.push("Category is required");
      for (const numCol of ["width", "gsm", "gst %", "material cost", "sales rate", "opening stock", "opening rate"]) {
        const val = getCell(numCol);
        if (val) {
          const num = Number(val);
          if (!Number.isFinite(num) || num < 0) {
            issues.push(`${numCol} must be a non-negative number`);
          } else if (numCol === "opening stock" && !Number.isInteger(num)) {
            issues.push("opening stock must be a whole number");
          }
        }
      }
      return issues;
    },
  });
}

function isValidProductAnalyticsUrl(raw: string): boolean {
  const trimmed = raw.trim();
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
}

async function validateProductAnalyticsCreateFile(file: File) {
  await validateStrictCreateTemplate(file, {
    blankHeaders: PRODUCT_ANALYTICS_BLANK_HEADERS,
    profileLabel: "Product Analytics",
    validateRow: (getCell) => {
      const issues: string[] = [];
      const operatorName = getCell("operator name");
      if (!operatorName) issues.push("Operator Name is required");
      else if (operatorName.length > 255) issues.push("Operator Name must be at most 255 characters");
      const day = getCell("day").toLowerCase();
      if (!day || !VALID_DAYS.has(day)) issues.push("Day must be Sunday through Saturday");
      const sku = getCell("seller sku");
      if (!sku) issues.push("Seller SKU is required");
      else if (sku.length > 255) issues.push("Seller SKU must be at most 255 characters");
      const url = getCell("amazon product url");
      if (!url || !isValidProductAnalyticsUrl(url)) {
        issues.push("Amazon Product URL must be a valid http/https URL");
      }
      return issues;
    },
  });
}

async function validatePurchaseChallanCreateFile(file: File) {
  await validateStrictCreateTemplate(file, {
    blankHeaders: PURCHASE_CHALLAN_BLANK_HEADERS,
    profileLabel: "Purchase Challan",
    validateRow: (getCell) => {
      const issues: string[] = [];
      const sku = getCell("particulars [sku]");
      if (!sku) issues.push("Particulars [SKU] is required");
      else if (sku.length > 255) issues.push("Particulars [SKU] must be at most 255 characters");
      if (getCell("particulars [name]").length > 255) {
        issues.push("Particulars [Name] must be at most 255 characters");
      }
      for (const qtyCol of [
        { key: "ord.qty", label: "Ord.Qty" },
        { key: "rec.qty", label: "Rec.Qty" },
      ]) {
        const val = getCell(qtyCol.key);
        if (val) {
          const num = Number(val);
          if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
            issues.push(`${qtyCol.label} must be a non-negative whole number`);
          }
        }
      }
      const rate = getCell("rate");
      if (rate) {
        const num = Number(rate);
        if (!Number.isFinite(num) || num < 0) {
          issues.push("Rate must be a non-negative number");
        }
      }
      if (getCell("po no").length > 100) issues.push("PO No must be at most 100 characters");
      if (getCell("challan no").length > 100) issues.push("Challan No must be at most 100 characters");
      const recDate = getCell("rec.date");
      if (recDate && normalizeSalesChallanDate(recDate) === null) {
        issues.push("Rec.Date must be a valid date (YYYY-MM-DD or DD-MM-YYYY)");
      }
      if (getCell("remarks").length > 500) issues.push("Remarks must be at most 500 characters");
      return issues;
    },
  });
}

function normalizeSalesChallanDate(raw: string): string | undefined | null {
  const val = raw.trim();
  if (!val) return undefined;

  const ymdMatch = val.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() === month - 1 &&
      dt.getUTCDate() === day
    ) {
      return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    return null;
  }

  const dmyMatch = val.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() === month - 1 &&
      dt.getUTCDate() === day
    ) {
      return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    return null;
  }

  const mdyShortMatch = val.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
  if (mdyShortMatch) {
    const month = Number(mdyShortMatch[1]);
    const day = Number(mdyShortMatch[2]);
    const year2 = Number(mdyShortMatch[3]);
    const year = year2 >= 70 ? 1900 + year2 : 2000 + year2;
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() === month - 1 &&
      dt.getUTCDate() === day
    ) {
      return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    return null;
  }

  if (/^\d{4,5}(\.\d+)?$/.test(val)) {
    const serial = Number(val);
    if (serial >= 1 && serial <= 80000) {
      const utcMs = Math.round((serial - 25569) * 86400 * 1000);
      const dt = new Date(utcMs);
      if (!Number.isNaN(dt.getTime())) {
        return dt.toISOString().split("T")[0];
      }
    }
    return null;
  }

  if (/^\d{4}-\d{2}-\d{2}T/.test(val)) {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().split("T")[0];
    }
  }

  return null;
}

async function validateSalesChallanCreateFile(file: File) {
  await validateStrictCreateTemplate(file, {
    blankHeaders: SALES_CHALLAN_BLANK_HEADERS,
    profileLabel: "Sales Challan",
    validateRow: (getCell) => {
      const issues: string[] = [];
      const sku = getCell("particulars [sku]");
      if (!sku) issues.push("Particulars [SKU] is required");
      else if (sku.length > 255) issues.push("Particulars [SKU] must be at most 255 characters");
      const name = getCell("particulars [name]");
      if (name.length > 255) issues.push("Particulars [Name] must be at most 255 characters");
      const qty = getCell("quantity");
      if (qty) {
        const num = Number(qty);
        if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) {
          issues.push("Quantity must be a positive whole number");
        }
      }
      const rate = getCell("rate");
      if (rate) {
        const num = Number(rate);
        if (!Number.isFinite(num) || num < 0) {
          issues.push("Rate must be a non-negative number");
        }
      }
      const disDate = getCell("dis.date");
      if (disDate && normalizeSalesChallanDate(disDate) === null) {
        issues.push("Dis.Date must be a valid date (YYYY-MM-DD or DD-MM-YYYY)");
      }
      if (getCell("sub c.n").length > 100) issues.push("Sub C.N must be at most 100 characters");
      if (getCell("remarks").length > 500) issues.push("Remarks must be at most 500 characters");
      return issues;
    },
  });
}

export async function validateUpdateFile(
  profile: ProfileKey,
  sectionId: string,
  file: File,
  selectedFields?: string[]
) {
  const section = PROFILE_SECTIONS[profile].find((item) => item.id === sectionId);
  if (!section) throw new Error("Unknown upload section.");
  if (sectionId === "company-create") {
    await validateCompanyCreateFile(file);
    return;
  }
  if (sectionId === "ledger-create") {
    await validateLedgerCreateFile(file);
    return;
  }
  if (sectionId === "employee-create") {
    await validateEmployeeCreateFile(file);
    return;
  }
  if (sectionId === "salaried-create") {
    await validateSalariedCreateFile(file);
    return;
  }
  if (sectionId === "product-create") {
    await validateProductCreateFile(file);
    return;
  }
  if (sectionId === "material-create") {
    await validateMaterialCreateFile(file);
    return;
  }
  if (sectionId === "product-analytics-create") {
    await validateProductAnalyticsCreateFile(file);
    return;
  }
  if (sectionId === "purchase-challan-create") {
    await validatePurchaseChallanCreateFile(file);
    return;
  }
  if (sectionId === "sales-challan-create") {
    await validateSalesChallanCreateFile(file);
    return;
  }
  if (section.isCreate) return;

  const idHeader = getUpdateIdColumn(profile, sectionId).header;
  const hasSelectableFields = (section.fields?.length ?? 0) > 0;

  if (hasSelectableFields && (!selectedFields || selectedFields.length === 0)) {
    throw new Error("Please select at least one field before uploading for this section.");
  }

  const expectedList = hasSelectableFields
    ? [idHeader, ...(selectedFields ?? []), ...(section.fixedFields ?? [])]
    : [
      idHeader,
      ...(section.fixedFields ?? []),
      ...(sectionId.endsWith("-rack-address") ? ["Master SKU", "Rack Address"] : []),
    ];

  const allowed = new Set(expectedList.map(normalizeHeader));
  if (sectionId === "product-rack-address" || sectionId === "material-rack-address") {
    allowed.add(normalizeHeader("Variant SKU"));
  }

  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", raw: true });
  // Product imports skip sheets with no data. Other importers use the first sheet.
  const names = profile === "product" ? workbook.SheetNames : workbook.SheetNames.slice(0, 1);
  for (const name of names) {
    const sheet = workbook.Sheets[name];
    if (!sheet?.["!ref"]) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false });
    if (rows.length < 2) continue;

    const headers = rows[0];
    const hasDataRow = rows.slice(1).some((row) =>
      row.some((cell) => String(cell ?? "").trim() !== "")
    );
    if (!hasDataRow) continue;

    const used = new Set<number>();
    for (const row of rows) {
      row.forEach((cell, index) => {
        if (String(cell ?? "").trim()) used.add(index);
      });
    }

    const seen = new Set<string>();
    const invalid: string[] = [];
    for (const index of used) {
      const label = String(headers[index] ?? "").trim();
      const key = normalizeHeader(label);
      if (!key) invalid.push(`unnamed column ${index + 1}`);
      else if (!allowed.has(key)) invalid.push(label);
      else if (seen.has(key)) invalid.push(`${label} (duplicate)`);
      seen.add(key);
    }
    if (invalid.length) {
      throw new Error(
        `Uploaded headers do not match the selected fields. Unexpected column(s): ${invalid.join(", ")}.`
      );
    }

    const missing = expectedList.filter((h) => !seen.has(normalizeHeader(h)));
    if (missing.length) {
      throw new Error(
        `Uploaded headers do not match the selected fields. Missing column(s): ${missing.join(", ")}.`
      );
    }

    if (profile === "company") {
      const colByKey = new Map<string, number>();
      used.forEach((index) => {
        const key = normalizeHeader(String(headers[index] ?? "").trim());
        if (key) colByKey.set(key, index);
      });
      const getVal = (row: unknown[], k: string) => {
        const idx = colByKey.get(k);
        return idx === undefined ? "" : String(row[idx] ?? "").trim();
      };
      const rowErrors: string[] = [];
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const hasVal = [...colByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
        if (!hasVal) continue;
        const issues: string[] = [];
        const gst = getVal(row, "gstin").toUpperCase();
        if (gst && !GST_REGEX.test(gst)) issues.push("GSTIN must be a valid 15-character GSTIN");
        const pan = getVal(row, "pan number").toUpperCase();
        if (pan && !PAN_REGEX.test(pan)) issues.push("PAN Number must be a valid 10-character PAN");
        const email = getVal(row, "email");
        if (email && !EMAIL_REGEX.test(email)) issues.push("Email must be a valid email address");
        const phone = getVal(row, "phone");
        if (phone && !PHONE_REGEX.test(phone)) issues.push("Phone must be 10 to 15 digits");
        const pin = getVal(row, "pincode");
        if (pin && !PINCODE_REGEX.test(pin)) issues.push("Pincode must be a valid 6-digit Indian pincode");
        const acc = getVal(row, "account number");
        if (acc && !ACCOUNT_REGEX.test(acc)) issues.push("Account Number must be 6 to 20 digits");
        const ifsc = getVal(row, "ifsc code").toUpperCase();
        if (ifsc && !IFSC_REGEX.test(ifsc)) issues.push("IFSC Code must be a valid 11-character IFSC");
        const status = getVal(row, "status").toUpperCase();
        if (status && !["ACTIVE", "DRAFT", "INACTIVE"].includes(status)) {
          issues.push("Status must be ACTIVE, DRAFT, or INACTIVE");
        }
        if (issues.length) rowErrors.push(`Row ${i + 1}: ${issues.join("; ")}`);
      }
      if (rowErrors.length) {
        const preview = rowErrors.slice(0, 5).join(" | ");
        const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
        throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
      }
    }

    if (profile === "ledger") {
      const colByKey = new Map<string, number>();
      used.forEach((index) => {
        const key = normalizeHeader(String(headers[index] ?? "").trim());
        if (key) colByKey.set(key, index);
      });
      const getVal = (row: unknown[], k: string) => {
        const idx = colByKey.get(k);
        return idx === undefined ? "" : String(row[idx] ?? "").trim();
      };
      const rowErrors: string[] = [];
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const hasVal = [...colByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
        if (!hasVal) continue;
        const issues: string[] = [];
        if (!getVal(row, "ledger name")) issues.push("Ledger Name is required");
        const ob = getVal(row, "opening balance");
        if (ob && Number.isNaN(Number(ob))) issues.push("Opening Balance must be a valid number");
        const cd = getVal(row, "credit/debit").toLowerCase();
        if (cd && !["credit", "debit", "cr", "dr"].includes(cd)) issues.push("Credit/Debit must be Credit or Debit");
        const cdl = getVal(row, "credit debit limit");
        if (cdl && Number.isNaN(Number(cdl))) issues.push("Credit Debit Limit must be a valid number");
        const bdd = getVal(row, "bill due days");
        if (bdd && (Number.isNaN(Number(bdd)) || Number(bdd) < 0)) issues.push("Bill Due Days must be a non-negative number");
        const email = getVal(row, "email");
        if (email && !EMAIL_REGEX.test(email)) issues.push("Email must be a valid email address");
        const gst = getVal(row, "gst no").toUpperCase();
        if (gst && !GST_REGEX.test(gst)) issues.push("GST No must be a valid 15-character GSTIN");
        const pan = getVal(row, "pan number").toUpperCase();
        if (pan && !PAN_REGEX.test(pan)) issues.push("PAN Number must be a valid 10-character PAN");
        const acc = getVal(row, "account no");
        if (acc && !ACCOUNT_REGEX.test(acc)) issues.push("Account No must be 6 to 20 digits");
        const ifsc = getVal(row, "ifsc code").toUpperCase();
        if (ifsc && !IFSC_REGEX.test(ifsc)) issues.push("IFSC Code must be a valid 11-character IFSC");
        const bp = getVal(row, "billing pincode");
        if (bp && !PINCODE_REGEX.test(bp)) issues.push("Billing Pincode must be a valid 6-digit Indian pincode");
        const sp = getVal(row, "shipping pincode");
        if (sp && !PINCODE_REGEX.test(sp)) issues.push("Shipping Pincode must be a valid 6-digit Indian pincode");
        if (issues.length) rowErrors.push(`Row ${i + 1}: ${issues.join("; ")}`);
      }
      if (rowErrors.length) {
        const preview = rowErrors.slice(0, 5).join(" | ");
        const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
        throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
      }
    }

    if (profile === "employee") {
      const colByKey = new Map<string, number>();
      used.forEach((index) => {
        const key = normalizeHeader(String(headers[index] ?? "").trim());
        if (key) colByKey.set(key, index);
      });
      const getVal = (row: unknown[], k: string) => {
        const idx = colByKey.get(k);
        return idx === undefined ? "" : String(row[idx] ?? "").trim();
      };
      const isValidEmployeeDate = (val: string) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
          const [y, m, d] = val.split("-").map(Number);
          const dt = new Date(Date.UTC(y, m - 1, d));
          return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
        }
        if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(val)) {
          const [d, m, y] = val.split(/[-/]/).map(Number);
          const dt = new Date(Date.UTC(y, m - 1, d));
          return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
        }
        if (/^\d{4,5}(\.\d+)?$/.test(val)) {
          const n = Number(val);
          return n >= 1 && n <= 80000;
        }
        return !Number.isNaN(Date.parse(val));
      };
      const rowErrors: string[] = [];
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const hasVal = [...colByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
        if (!hasVal) continue;
        const issues: string[] = [];
        if (!getVal(row, "employee id")) issues.push("Employee ID is required");
        if (colByKey.has("full name") && !getVal(row, "full name")) issues.push("Full Name is required");
        if (colByKey.has("department") && !getVal(row, "department")) issues.push("Department is required");
        if (colByKey.has("designation") && !getVal(row, "designation")) issues.push("Designation is required");
        const dob = getVal(row, "date of birth");
        if (dob && !isValidEmployeeDate(dob)) issues.push("Date of Birth must be a valid date (YYYY-MM-DD or DD-MM-YYYY)");
        const status = getVal(row, "active status").toUpperCase();
        if (status && !["ACTIVE", "INACTIVE", "TRUE", "FALSE", "YES", "NO", "1", "0"].includes(status)) {
          issues.push("Active Status must be ACTIVE or INACTIVE");
        }
        const mobile = getVal(row, "mobile no");
        if (colByKey.has("mobile no") && (!mobile || !PHONE_REGEX.test(mobile))) {
          issues.push("Mobile No must be 10 to 15 digits");
        }
        const email = getVal(row, "personal email") || getVal(row, "email");
        if (email && !EMAIL_REGEX.test(email)) issues.push("Personal Email must be a valid email address");
        const aadhar = getVal(row, "aadhar no");
        if (aadhar && !AADHAR_REGEX.test(aadhar)) issues.push("Aadhar No must be a valid 12-digit number");
        const pan = getVal(row, "pan no").toUpperCase();
        if (pan && !PAN_REGEX.test(pan)) issues.push("PAN No must be a valid 10-character PAN");
        const acc = getVal(row, "account number");
        if (acc && !ACCOUNT_REGEX.test(acc)) issues.push("Account Number must be 6 to 20 digits");
        const ifsc = getVal(row, "ifsc code").toUpperCase();
        if (ifsc && !IFSC_REGEX.test(ifsc)) issues.push("IFSC Code must be a valid 11-character IFSC");
        if (issues.length) rowErrors.push(`Row ${i + 1}: ${issues.join("; ")}`);
      }
      if (rowErrors.length) {
        const preview = rowErrors.slice(0, 5).join(" | ");
        const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
        throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
      }
    }

    if (profile === "salaried") {
      const colByKey = new Map<string, number>();
      used.forEach((index) => {
        const key = normalizeHeader(String(headers[index] ?? "").trim());
        if (key) colByKey.set(key, index);
      });
      const getVal = (row: unknown[], k: string) => {
        const idx = colByKey.get(k);
        return idx === undefined ? "" : String(row[idx] ?? "").trim();
      };
      const nonNegFields = [
        { key: "basic salary", label: "Basic Salary" },
        { key: "hra", label: "HRA" },
        { key: "conveyance allowance", label: "Conveyance Allowance" },
        { key: "special allowance", label: "Special Allowance" },
        { key: "medical allowance", label: "Medical Allowance" },
        { key: "pf deduction", label: "PF Deduction" },
        { key: "esi deduction", label: "ESI Deduction" },
        { key: "professional tax", label: "Professional Tax" },
        { key: "tds", label: "TDS" },
        { key: "absent hours", label: "Absent Hours" },
        { key: "overtime hours", label: "Overtime Hours" },
        { key: "paid leave days", label: "Paid Leave Days" },
        { key: "unpaid leave days", label: "Unpaid Leave Days" },
      ];
      const rowErrors: string[] = [];
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const hasVal = [...colByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
        if (!hasVal) continue;
        const issues: string[] = [];
        if (!getVal(row, "employee id")) issues.push("Employee ID is required");
        for (const f of nonNegFields) {
          const val = getVal(row, f.key);
          if (val !== "") {
            const num = Number(val);
            if (!Number.isFinite(num) || num < 0) {
              issues.push(`${f.label} must be a non-negative number`);
            }
          }
        }
        const wd = getVal(row, "working days");
        if (wd !== "") {
          const n = Number(wd);
          if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 366) {
            issues.push("Working Days must be a whole number between 1 and 366");
          }
        }
        if (issues.length) rowErrors.push(`Row ${i + 1}: ${issues.join("; ")}`);
      }
      if (rowErrors.length) {
        const preview = rowErrors.slice(0, 5).join(" | ");
        const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
        throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
      }
    }

    if (profile === "material") {
      const colByKey = new Map<string, number>();
      used.forEach((index) => {
        const key = normalizeHeader(String(headers[index] ?? "").trim());
        if (key) colByKey.set(key, index);
      });
      const getVal = (row: unknown[], k: string) => {
        const idx = colByKey.get(k);
        return idx === undefined ? "" : String(row[idx] ?? "").trim();
      };
      const nonNegFloatFields = [
        { key: "gst %", label: "GST %" },
        { key: "material points", label: "Material Points" },
        { key: "material cost", label: "Material Cost" },
        { key: "sales rate", label: "Sales Rate" },
        { key: "dealer rate", label: "Dealer Rate" },
        { key: "retail rate", label: "Retail Rate" },
        { key: "mrp", label: "MRP" },
        { key: "less %", label: "Less %" },
        { key: "opening rate", label: "Opening Rate" },
        { key: "width", label: "Width" },
        { key: "gsm", label: "GSM" },
      ];
      const nonNegIntFields = [
        { key: "minimum stock", label: "Minimum Stock" },
        { key: "re-order level stock", label: "Re-Order Level Stock" },
        { key: "opening stock", label: "Opening Stock" },
      ];
      const boolVals = new Set(["yes", "no", "true", "false", "1", "0", "y", "n", "active", "inactive"]);
      const rowErrors: string[] = [];
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const hasVal = [...colByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
        if (!hasVal) continue;
        const issues: string[] = [];
        if (!getVal(row, "material sku")) issues.push("Material SKU is required");
        if (colByKey.has("master sku") && !getVal(row, "master sku")) issues.push("Master SKU is required");
        if (colByKey.has("material name") && !getVal(row, "material name")) issues.push("Material Name is required");
        if (colByKey.has("category") && !getVal(row, "category")) issues.push("Category is required");
        for (const f of nonNegFloatFields) {
          const val = getVal(row, f.key);
          if (val !== "") {
            const num = Number(val);
            if (!Number.isFinite(num) || num < 0) issues.push(`${f.label} must be a non-negative number`);
          }
        }
        for (const f of nonNegIntFields) {
          const val = getVal(row, f.key);
          if (val !== "") {
            const num = Number(val);
            if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
              issues.push(`${f.label} must be a non-negative whole number`);
            }
          }
        }
        for (const bf of [
          { key: "active", label: "Active" },
          { key: "is paired", label: "Is Paired" },
        ]) {
          const val = getVal(row, bf.key).toLowerCase();
          if (val && !boolVals.has(val)) issues.push(`${bf.label} must be Yes or No`);
        }
        if (issues.length) rowErrors.push(`Row ${i + 1}: ${issues.join("; ")}`);
      }
      if (rowErrors.length) {
        const preview = rowErrors.slice(0, 5).join(" | ");
        const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
        throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
      }
    }

    if (profile === "product") {
      const colByKey = new Map<string, number>();
      used.forEach((index) => {
        const key = normalizeHeader(String(headers[index] ?? "").trim());
        if (key) colByKey.set(key, index);
      });
      const getVal = (row: unknown[], k: string) => {
        const idx = colByKey.get(k);
        return idx === undefined ? "" : String(row[idx] ?? "").trim();
      };
      const nonNegFloatFields = [
        { key: "gst %", label: "GST %" },
        { key: "cost", label: "Cost" },
        { key: "dealer rate", label: "Dealer Rate" },
        { key: "retail rate", label: "Retail Rate" },
        { key: "mrp", label: "MRP" },
        { key: "product points", label: "Product Points" },
      ];
      const nonNegIntFields = [
        { key: "opening stock", label: "Opening Stock" },
        { key: "minimum stock", label: "Minimum Stock" },
        { key: "re-order level stock", label: "Re-Order Level Stock" },
      ];
      const boolVals = new Set(["yes", "no", "true", "false", "1", "0", "y", "n", "active", "inactive"]);
      const rowErrors: string[] = [];
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const hasVal = [...colByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
        if (!hasVal) continue;
        const issues: string[] = [];
        const idNorm = normalizeHeader(idHeader);
        if (!getVal(row, idNorm)) {
          issues.push(`${idHeader.replace(/\*$/, "")} is required`);
        }
        if (colByKey.has("variant sku") && !getVal(row, "variant sku")) {
          issues.push("Variant SKU is required");
        }
        if (colByKey.has("master sku") && !getVal(row, "master sku")) {
          issues.push("Master SKU is required");
        }
        if (colByKey.has("name") && !getVal(row, "name")) {
          issues.push("Name is required");
        }
        if (colByKey.has("category") && !getVal(row, "category")) {
          issues.push("Category is required");
        }
        for (const f of nonNegFloatFields) {
          const val = getVal(row, f.key);
          if (val !== "") {
            const num = Number(val);
            if (!Number.isFinite(num) || num < 0) issues.push(`${f.label} must be a non-negative number`);
          }
        }
        for (const f of nonNegIntFields) {
          const val = getVal(row, f.key);
          if (val !== "") {
            const num = Number(val);
            if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
              issues.push(`${f.label} must be a non-negative whole number`);
            }
          }
        }
        for (const bf of [
          { key: "active", label: "Active" },
          { key: "is paired", label: "Is Paired" },
        ]) {
          const val = getVal(row, bf.key).toLowerCase();
          if (val && !boolVals.has(val)) issues.push(`${bf.label} must be Yes or No`);
        }
        const barcodeVal = getVal(row, "generate barcode").toLowerCase();
        if (barcodeVal && !["yes", "no"].includes(barcodeVal)) {
          issues.push("Generate Barcode must be Yes or No");
        }
        if (issues.length) rowErrors.push(`Row ${i + 1}: ${issues.join("; ")}`);
      }
      if (rowErrors.length) {
        const preview = rowErrors.slice(0, 5).join(" | ");
        const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
        throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
      }
    }

    if (profile === "productAnalytics") {
      const colByKey = new Map<string, number>();
      used.forEach((index) => {
        const key = normalizeHeader(String(headers[index] ?? "").trim());
        if (key) colByKey.set(key, index);
      });
      const getVal = (row: unknown[], k: string) => {
        const idx = colByKey.get(k);
        return idx === undefined ? "" : String(row[idx] ?? "").trim();
      };
      const rowErrors: string[] = [];
      const idNorm = normalizeHeader(idHeader);
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const hasVal = [...colByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
        if (!hasVal) continue;
        const issues: string[] = [];
        const sku = getVal(row, idNorm);
        if (!sku) {
          issues.push("Seller SKU is required");
        } else if (sku.length > 255) {
          issues.push("Seller SKU must be at most 255 characters");
        }
        const operatorName = getVal(row, "operator name");
        if (operatorName.length > 255) {
          issues.push("Operator Name must be at most 255 characters");
        }
        const day = getVal(row, "day").toLowerCase();
        if (day && !VALID_DAYS.has(day)) {
          issues.push("Day must be Sunday through Saturday");
        }
        const url = getVal(row, "product url");
        if (url && !isValidProductAnalyticsUrl(url)) {
          issues.push("Product URL must be a valid http/https URL");
        }
        if (issues.length) rowErrors.push(`Row ${i + 1}: ${issues.join("; ")}`);
      }
      if (rowErrors.length) {
        const preview = rowErrors.slice(0, 5).join(" | ");
        const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
        throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
      }
    }

    if (profile === "salesChallan") {
      const colByKey = new Map<string, number>();
      used.forEach((index) => {
        const key = normalizeHeader(String(headers[index] ?? "").trim());
        if (key) colByKey.set(key, index);
      });
      const getVal = (row: unknown[], k: string) => {
        const idx = colByKey.get(k);
        return idx === undefined ? "" : String(row[idx] ?? "").trim();
      };
      const rowErrors: string[] = [];
      const idNorm = normalizeHeader(idHeader);
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const hasVal = [...colByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
        if (!hasVal) continue;
        const issues: string[] = [];
        const sku = getVal(row, idNorm);
        if (!sku) {
          issues.push("Particulars [SKU] is required");
        } else if (sku.length > 255) {
          issues.push("Particulars [SKU] must be at most 255 characters");
        }
        if (getVal(row, "particulars [name]").length > 255) {
          issues.push("Particulars [Name] must be at most 255 characters");
        }
        const qty = getVal(row, "quantity");
        if (qty !== "") {
          const num = Number(qty);
          if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) {
            issues.push("Quantity must be a positive whole number");
          }
        }
        const rate = getVal(row, "rate");
        if (rate !== "") {
          const num = Number(rate);
          if (!Number.isFinite(num) || num < 0) {
            issues.push("Rate must be a non-negative number");
          }
        }
        const disDate = getVal(row, "dis.date");
        if (disDate !== "" && normalizeSalesChallanDate(disDate) === null) {
          issues.push("Dis.Date must be a valid date (YYYY-MM-DD or DD-MM-YYYY)");
        }
        if (getVal(row, "sub c.n").length > 100) {
          issues.push("Sub C.N must be at most 100 characters");
        }
        if (getVal(row, "remarks").length > 500) {
          issues.push("Remarks must be at most 500 characters");
        }
        if (issues.length) rowErrors.push(`Row ${i + 1}: ${issues.join("; ")}`);
      }
      if (rowErrors.length) {
        const preview = rowErrors.slice(0, 5).join(" | ");
        const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
        throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
      }
    }

    if (profile === "purchaseChallan") {
      const colByKey = new Map<string, number>();
      used.forEach((index) => {
        const key = normalizeHeader(String(headers[index] ?? "").trim());
        if (key) colByKey.set(key, index);
      });
      const getVal = (row: unknown[], k: string) => {
        const idx = colByKey.get(k);
        return idx === undefined ? "" : String(row[idx] ?? "").trim();
      };
      const rowErrors: string[] = [];
      const idNorm = normalizeHeader(idHeader);
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const hasVal = [...colByKey.values()].some((idx) => String(row[idx] ?? "").trim() !== "");
        if (!hasVal) continue;
        const issues: string[] = [];
        const challanNo = getVal(row, idNorm);
        if (!challanNo) {
          issues.push("Challan No is required");
        } else if (challanNo.length > 100) {
          issues.push("Challan No must be at most 100 characters");
        }
        const sku = getVal(row, "particulars [sku]");
        if (!sku) {
          issues.push("Particulars [SKU] is required");
        } else if (sku.length > 255) {
          issues.push("Particulars [SKU] must be at most 255 characters");
        }
        if (getVal(row, "particulars [name]").length > 255) {
          issues.push("Particulars [Name] must be at most 255 characters");
        }
        for (const qtyCol of [
          { key: "ord.qty", label: "Ord.Qty" },
          { key: "rec.qty", label: "Rec.Qty" },
        ]) {
          const qty = getVal(row, qtyCol.key);
          if (qty !== "") {
            const num = Number(qty);
            if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
              issues.push(`${qtyCol.label} must be a non-negative whole number`);
            }
          }
        }
        const rate = getVal(row, "rate");
        if (rate !== "") {
          const num = Number(rate);
          if (!Number.isFinite(num) || num < 0) {
            issues.push("Rate must be a non-negative number");
          }
        }
        if (getVal(row, "po no").length > 100) {
          issues.push("PO No must be at most 100 characters");
        }
        const recDate = getVal(row, "rec.date");
        if (recDate !== "" && normalizeSalesChallanDate(recDate) === null) {
          issues.push("Rec.Date must be a valid date (YYYY-MM-DD or DD-MM-YYYY)");
        }
        if (getVal(row, "remarks").length > 500) {
          issues.push("Remarks must be at most 500 characters");
        }
        if (issues.length) rowErrors.push(`Row ${i + 1}: ${issues.join("; ")}`);
      }
      if (rowErrors.length) {
        const preview = rowErrors.slice(0, 5).join(" | ");
        const suffix = rowErrors.length > 5 ? ` (and ${rowErrors.length - 5} more error(s))` : "";
        throw new Error(`Invalid data in uploaded file: ${preview}${suffix}`);
      }
    }

    if (seen.size) return;
  }
  throw new Error("The upload needs a header row and at least one data row.");
}
