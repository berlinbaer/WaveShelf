/**
 * High-contrast, distinct soft-bright colors chosen so pure black (#000000)
 * text always stays crisp and legible on every tag bubble.
 */
export const TAG_COLOR_PALETTE: string[] = [
  '#7DD3FC', // sky
  '#86EFAC', // mint
  '#FCD34D', // amber
  '#FCA5A5', // coral
  '#C4B5FD', // lavender
  '#BEF264', // lime
  '#FDBA74', // peach
  '#93C5FD', // periwinkle
  '#F9A8D4', // rose
  '#67E8F9', // cyan
  '#FDE68A', // butter
  '#D8B4FE', // lilac
  '#6EE7B7', // seafoam
  '#FBCFE8', // blush
  '#A5B4FC', // indigo mist
  '#FCD5CE', // apricot
  '#A3E635', // bright lime
  '#5EEAD4', // aqua
  '#E9D5FF', // orchid
  '#FED7AA', // melon
  '#BAE6FD', // ice blue
  '#D9F99D', // pistachio
  '#FECDD3', // soft pink
  '#CBD5E1', // cool silver
  '#99F6E4', // teal mist
  '#FEF08A', // lemon
  '#E2E8F0', // slate light
  '#F5D0FE', // soft magenta
  '#BBF7D0', // spring green
  '#BFDBFE', // powder blue
];

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) =>
    ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (v: number) =>
    Math.round(v * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`.toUpperCase();
}

/**
 * Picks a unique color not currently used by any existing tag.
 * Falls back to golden-angle HSL generation if all preset swatches are taken.
 */
export function pickUniqueTagColor(usedColors: Iterable<string>): string {
  const used = new Set(Array.from(usedColors).map((c) => c.toUpperCase()));
  for (const hex of TAG_COLOR_PALETTE) {
    if (!used.has(hex.toUpperCase())) return hex;
  }
  let idx = used.size + 1;
  while (idx < 500) {
    const hue = (idx * 137.508) % 360;
    const sat = 68 + (idx % 3) * 8;
    const light = 76 + (idx % 2) * 5;
    const candidate = hslToHex(hue, sat, light);
    if (!used.has(candidate)) return candidate;
    idx++;
  }
  return '#7DD3FC';
}

/**
 * Ensures every tag in an array has a unique color assigned, preserving any
 * existing custom colors while backfilling missing or duplicate ones.
 */
export function ensureUniqueTagColors<T extends { id: string; color?: string }>(tags: T[]): T[] {
  const used = new Set<string>();
  return tags.map((tag) => {
    const existing = tag.color?.toUpperCase();
    if (existing && !used.has(existing)) {
      used.add(existing);
      return tag;
    }
    const nextColor = pickUniqueTagColor(used);
    used.add(nextColor.toUpperCase());
    return { ...tag, color: nextColor };
  });
}

export function getTagBubbleColor(tag?: { color?: string }): string {
  return tag?.color || '#CBD5E1';
}
