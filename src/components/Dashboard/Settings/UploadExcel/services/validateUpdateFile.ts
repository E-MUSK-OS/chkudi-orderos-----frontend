import { PROFILE_SECTIONS, type ProfileKey } from "../constants/uploadExcel.constants";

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

export async function validateUpdateFile(profile: ProfileKey, sectionId: string, file: File) {
  const section = PROFILE_SECTIONS[profile].find((item) => item.id === sectionId);
  if (!section) throw new Error("Unknown upload section.");
  if (section.isCreate) return;

  const allowed = new Set([
    getUpdateIdColumn(profile, sectionId).header,
    ...(section.fields ?? []),
    ...(sectionId === "product-sku-details" ? ["Variant SKU (Reference)"] : []),
    ...(section.fixedFields ?? []),
    ...(sectionId.endsWith("-rack-address") ? ["Master SKU", "Rack Address"] : []),
  ].map(normalizeHeader));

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
      throw new Error(`Invalid columns for this section: ${invalid.join(", ")}. Use the Download template for this section.`);
    }
    if (seen.size) return;
  }
  throw new Error("The upload needs a header row and at least one data row.");
}
