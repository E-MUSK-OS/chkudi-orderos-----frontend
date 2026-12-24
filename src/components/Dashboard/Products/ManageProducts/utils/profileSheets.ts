import type { Product } from "../types/product.types";

type Variant = {
  variantSku: string; asin?: string; myntraSku?: string; fsnCode?: string;
  cost?: number; mrp?: number; isActive: boolean; rackAddress?: string;
  attributes?: { productAttribute: { attributeName: string }; attributeValue: string }[];
  inventories?: { availableStock: number; reservedStock: number }[];
};

function amount(value?: string) {
  if (!value?.trim()) return null;
  return Number.isFinite(Number(value)) ? Number(value) : value;
}

export function productsForExport(products: Product[], filtered: Product[], selectedIds: string[]) {
  if (!selectedIds.length) return filtered;
  // Selections can span multiple pages and survive filter changes.
  const selected = new Set(selectedIds);
  return products.filter(product => selected.has(product.id));
}

export function profileSheets(products: Product[]) {
  const variants = products.flatMap(p => (p.variants ?? []).map((v: Variant) => ({
    p, v, attributes: new Map(v.attributes?.map(a => [a.productAttribute.attributeName, a.attributeValue])),
  })));
  const names = [...new Set(variants.flatMap(row => [...row.attributes.keys()]))];
  return [
    {
      name: "Products",
      headers: ["Master SKU", "Product Name", "Status", "Brand", "Category", "Sub Category",
        "SKU", "ASIN", "Myntra SKU", "FSN Code", "Marketplace", "Unit", "Colors", "Sizes", "Gender",
        "MRP", "Cost", "Dealer Rate", "Retail Rate", "HSN Code", "GST Rate (%)", "Rack Address",
        "Opening Stock", "Minimum Stock", "Reorder Stock", "Reference Party", "Description", "Image URL"],
      rows: products.map(p => [
        p.masterSku, p.productName, p.isActive ? "Active" : "Inactive", p.brand, p.category, p.subCategory,
        p.sku, p.asin, p.myntraSku, p.fsnCode, Array.isArray(p.marketplace) ? p.marketplace.join(", ") : p.marketplace,
        p.unit, p.colors?.join(", "), p.sizeList, p.gender, amount(p.mrp), p.productCost, p.dealerRate,
        p.retailRate, p.hsnCode, p.gstRate, p.rackAddress, p.openingStock, p.minimumStock, p.reorderLevelStock,
        p.referenceParty, p.description, p.imageUrl,
      ]),
    },
    {
      name: "Variants",
      headers: ["Master SKU", "Variant SKU", ...names, "ASIN", "Status", "MRP", "Cost", "Available Stock",
        "Reserved Stock", "Rack Address", "Myntra SKU", "FSN Code", "Product Name"],
      rows: variants.map(({ p, v, attributes }) => [
        p.masterSku, v.variantSku, ...names.map(name => attributes.get(name)), v.asin,
        v.isActive ? "Active" : "Inactive", v.mrp, v.cost,
        v.inventories?.reduce((sum, i) => sum + i.availableStock, 0),
        v.inventories?.reduce((sum, i) => sum + i.reservedStock, 0),
        v.rackAddress, v.myntraSku, v.fsnCode, p.productName,
      ]),
    },
  ];
}
