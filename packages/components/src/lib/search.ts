// Turkish-aware text matching for client-side filters (sidebar search,
// pickers). Folding maps every character to exactly one character, so indices
// in the folded text are indices in the original and matches can be
// highlighted.

const folds: Record<string, string> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
  â: "a",
  î: "i",
  û: "u",
};

const foldable = new RegExp(`[${Object.keys(folds).join("")}]`, "g");

/** Lowercases with Turkish rules and drops diacritics: "Müşteriler" → "musteriler". */
export function foldText(text: string): string {
  // In one pass when lowercasing keeps every position, which is nearly always;
  // long histories are folded whole on the first search.
  const whole = text.toLocaleLowerCase("tr");
  if (whole.length === text.length) return whole.replace(foldable, (ch) => folds[ch] ?? ch);
  let out = "";
  for (const ch of text) {
    const lower = ch.toLocaleLowerCase("tr");
    // A few characters lowercase to two code units outside Turkish; keep the
    // original then so indices stay aligned.
    const one = lower.length === ch.length ? lower : ch;
    out += folds[one] ?? one;
  }
  return out;
}

// Kept: `localeCompare` with options builds a collator for every pair, which is most of the time of a long sort.
const collator = new Intl.Collator("tr", { numeric: true, sensitivity: "base" });

/**
 * The order of two texts in a list, for `sort`: the Turkish alphabet, without regard to case, and numbers in them by
 * their value ("Cadde 9" before "Cadde 10").
 */
export function compareText(a: string, b: string): number {
  return collator.compare(a, b);
}

/** Whether the query occurs in the label or one of the keywords; an empty query matches everything. */
export function matchesQuery(query: string, label: string, keywords: readonly string[] = []): boolean {
  const q = foldText(query.trim());
  if (!q) return true;
  return foldText(label).includes(q) || keywords.some((k) => foldText(k).includes(q));
}

/** The first occurrence of the query in the text as [start, end), or null. */
export function matchRange(text: string, query: string): [number, number] | null {
  const q = foldText(query.trim());
  if (!q) return null;
  const at = foldText(text).indexOf(q);
  return at < 0 ? null : [at, at + q.length];
}

/**
 * Every occurrence of every word of the query in the text, merged and in
 * order, as [start, end) pairs: what to mark for a search that wants all words.
 */
export function matchRanges(text: string, query: string): [number, number][] {
  const words = foldText(query.trim()).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const folded = foldText(text);
  const found: [number, number][] = [];
  for (const w of words) {
    for (let at = folded.indexOf(w); at >= 0; at = folded.indexOf(w, at + w.length))
      found.push([at, at + w.length]);
  }
  found.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of found) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}
