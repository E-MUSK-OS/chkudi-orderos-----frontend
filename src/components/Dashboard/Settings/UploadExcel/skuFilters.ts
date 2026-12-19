export function selectedSkus(value?: string | string[]) {
  const entries = Array.isArray(value) ? value : value?.split(",") ?? [];
  const skus = new Set(entries.map((sku) => sku.trim()).filter(Boolean));
  return skus.has("All") ? new Set<string>() : skus;
}

export type VariantIndex = Map<string, Set<string>>;

export function indexVariants(products: { masterSku?: string; variants?: { variantSku?: string }[] }[]) {
  const index: VariantIndex = new Map();
  for (const product of products) {
    const master = String(product.masterSku ?? "").trim();
    const variants = index.get(master) ?? new Set<string>();
    for (const variant of product.variants ?? []) {
      const sku = String(variant.variantSku ?? "").trim();
      if (sku) variants.add(sku);
    }
    index.set(master, variants);
  }
  return index;
}

export function availableVariants(index: VariantIndex, selection?: string | string[]) {
  const result = new Set<string>();
  if (!selection?.length) return result;
  const masters = selectedSkus(selection);
  for (const [master, variants] of index) {
    if (masters.size && !masters.has(master)) continue;
    for (const variant of variants) result.add(variant);
  }
  return result;
}
