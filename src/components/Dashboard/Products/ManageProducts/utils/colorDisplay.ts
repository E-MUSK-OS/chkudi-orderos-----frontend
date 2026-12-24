type ColorOption = { field: string; value: string; label?: string | null };

// Keep raw keys for image lookups and edits. Only translate known swatches.
export function colorDisplayName(
  options: ColorOption[],
  presets: { name: string; hex: string }[]
) {
  const names = new Map(presets.map(p => [p.hex.toUpperCase(), p.name]));
  for (const option of options) {
    if (!/^colou?rs?$/i.test(option.field)) continue;
    const value = option.value.trim();
    const label = option.label?.trim() || "";
    const [hex, name] = value.startsWith("#") ? [value, label] : [label, value];
    if (hex.startsWith("#") && name && !name.startsWith("#") && name !== "__DELETED__") {
      names.set(hex.toUpperCase(), name);
    }
  }
  return (color: string) => names.get(color.trim().toUpperCase()) ?? color;
}
