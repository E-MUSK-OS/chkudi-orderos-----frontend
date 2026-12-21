export type Source = { accountId: string; code: string; vendorCode?: string };
type Selection = { mode: "lookup" | "children" | "find"; skus: string[] }
  | { mode: "items"; skus: string[]; identifiers: string[] };
type Candidate = { masterSku: string; sku: string; isParent: boolean };
type PageRequest = Source & { start: number; end: number; selection?: Selection; pageToken?: string };
type Cursor = { next: string | null; limited: boolean; failed: number };
export type Page = { codes: string[] } | { split: number } |
  (Cursor & { checked: number; candidates: Candidate[] }) | (Cursor & {
  added: number; existing: number; inactive: number;
  masters: number; variants: number; conflicts: number;
  matched?: string[]; parents?: string[];
  continuations?: { sku: string; token: string }[];
});
export type ImportRequest = { sources: Source[]; skus?: string[]; searchOlder?: boolean };

export function parseMasterSkus(input: string) {
  const skus = new Map<string, string>();
  for (const part of input.split(/[,;\r\n\t]+/)) {
    const sku = part.trim();
    if (sku && !skus.has(sku.toUpperCase())) skus.set(sku.toUpperCase(), sku);
  }
  return [...skus.values()];
}

export async function runVendorImport(
  { sources, skus, searchOlder = false }: ImportRequest,
  request: (body: PageRequest) => Promise<Page>,
  progress: (message: string) => void,
) {
  if (skus && !skus.length) throw Error("Enter at least one Master SKU.");
  const end = Date.now();
  const queue = [...sources];
  const found = new Set<string>();
  const ambiguous = new Set<string>();
  const issues: string[] = [];
  let added = 0, existing = 0, failed = 0, inactive = 0;
  let masters = 0, variants = 0, conflicts = 0, checked = 0;

  for (const source of queue) {
    const parents = new Map<string, string | undefined>();
    const matched = new Set<string>();
    const candidates: Candidate[] = [];
    async function fetchPages(selection?: Selection, resume?: string) {
      const ranges = [{ start: 0, end }];
      while (ranges.length) {
        const range = ranges.pop()!;
        const seen = new Set<string>();
        let pageToken = resume;
        if (pageToken) seen.add(pageToken);
        resume = undefined;
        do {
          const page = await request({ ...source, ...range, selection, pageToken });
          if ("codes" in page) {
            if (source.vendorCode) throw Error("Unexpected Vendor code response.");
            for (const vendorCode of page.codes) queue.push({ ...source, vendorCode });
            return false;
          }
          if ("split" in page) {
            ranges.push({ start: page.split + 1, end: range.end }, { start: range.start, end: page.split });
            break;
          }
          if ("candidates" in page) {
            candidates.push(...page.candidates);
            checked += page.checked;
            progress(`Searching Amazon directly. ${checked} listings checked. Keep this tab open.`);
          } else {
            for (const sku of page.matched ?? []) {
              matched.add(sku.toUpperCase());
              found.add(sku.toUpperCase());
            }
            if (selection?.mode === "lookup") {
              for (const sku of page.parents ?? []) parents.set(sku, undefined);
              for (const { sku, token } of page.continuations ?? []) parents.set(sku, token);
            }
            added += page.added;
            existing += page.existing;
            failed += page.failed;
            inactive += page.inactive;
            masters += page.masters;
            variants += page.variants;
            conflicts += page.conflicts;
            progress(`${masters} new masters and ${variants} new variants. Keep this tab open.`);
          }
          if (page.limited || (page.next && seen.has(page.next))) throw Error("Amazon returned incomplete results.");
          pageToken = page.next || undefined;
          if (pageToken) seen.add(pageToken);
        } while (pageToken);
      }
      return true;
    }

    try {
      if (!skus) {
        await fetchPages();
        continue;
      }
      // The server reads two families in parallel and commits them together.
      // Numeric-only input can use Amazon's larger exact-identifier batch.
      let expanded = false;
      const batchSize = skus.every(s => /^\d+$/.test(s)) ? 20 : 2;
      for (let i = 0; i < skus.length; i += batchSize) {
        const batch = skus.slice(i, i + batchSize);
        progress(`Reading ${batch.join(", ")} from Amazon. Keep this tab open.`);
        if (!await fetchPages({ mode: "lookup", skus: batch })) {
          expanded = true;
          break;
        }
      }
      if (expanded) continue;
      for (const [parent, token] of parents) await fetchPages({ mode: "children", skus: [parent] }, token);
      // Search once for all unresolved styles. Do not write until ambiguous numbers are excluded.
      const unresolved = skus.filter(s => !matched.has(s.toUpperCase()) && (searchOlder || /^\d+$/.test(s)));
      if (!unresolved.length) continue;
      await fetchPages({ mode: "find", skus: unresolved });
      for (const sku of unresolved) {
        const key = sku.toUpperCase();
        const exact = candidates.find(c => c.masterSku.toUpperCase() === key);
        const choices = exact ? [exact.masterSku] : [...new Set(candidates
          .filter(c => /^\d+$/.test(sku) && c.masterSku.endsWith("-" + sku)).map(c => c.masterSku))];
        if (choices.length > 1) {
          ambiguous.add(sku);
          issues.push(`Multiple matches for ${sku}. Enter a full Master SKU, e.g. ${choices.slice(0, 3).join(", ")}.`);
          continue;
        }
        if (!choices.length) continue;
        const master = choices[0].toUpperCase();
        if (!matched.has(master)) {
          const rows = candidates.filter(c => c.masterSku.toUpperCase() === master);
          const ids = [...new Set(rows.sort((a,b) => Number(b.isParent) - Number(a.isParent)).map(c => c.sku))];
          for (let i = 0; i < ids.length; i += 20) {
            await fetchPages({ mode: "items", skus: choices, identifiers: ids.slice(i, i + 20) });
          }
        }
        if (matched.has(master)) found.add(key);
      }
    } catch (error) {
      issues.push((source.vendorCode ?? source.code) + " - " + (error instanceof Error ? error.message : "Import interrupted."));
    }
  }
  const missing = skus?.filter(s => !found.has(s.toUpperCase()) && !ambiguous.has(s)) ?? [];
  const summary = [`${added + existing + failed + conflicts} listings checked. ${masters} new masters, ${variants} new variants, ${existing} already in OrderOS, ${failed} failed.`];
  if (missing.length) {
    const hint = !searchOlder && missing.some(s => !/^\d+$/.test(s))
      ? "Check capitalization or enable Search older listings." : "Check the Master SKU in Amazon.";
    issues.push(`No confirmed match for ${missing.slice(0, 8).join(", ")}${missing.length > 8 ? " and " + (missing.length - 8) + " more" : ""}. ${hint}`);
  }
  if (conflicts) issues.push(`${conflicts} listings skipped due to master SKU conflicts.`);
  if (inactive) summary.push(`${inactive} inactive variants. Review MRP, name and category.`);
  return { incomplete: Boolean(issues.length || failed), description: [...summary, ...issues].join(" ") };
}
