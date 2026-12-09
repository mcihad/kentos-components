/*
 * Turkish address as plain values: il, ilçe and mahalle are ids from the
 * application's own data (the kit ships none), the rest is what the user
 * typed. `common/address-picker` edits it; `formatAddress` writes it as one
 * line.
 */

/** The parts of an address, in the order a form asks for them. */
export type AddressPart = "il" | "ilce" | "mahalle" | "sokak" | "binaNo" | "daire" | "postaKodu";

/** An address: ids of the chosen il, ilçe and mahalle (`null` while not chosen) and free text. */
export type AddressValue = {
  il: string | null;
  ilce: string | null;
  mahalle: string | null;
  /** Street or avenue: "Gül Sokak", "12. Sok.", "Atatürk Caddesi". */
  sokak: string;
  binaNo: string;
  daire: string;
  /** Five digits, or "". */
  postaKodu: string;
};

/** The names of the chosen il, ilçe and mahalle, which the value holds only as ids. */
export type AddressNames = { il?: string | null; ilce?: string | null; mahalle?: string | null };

/** An address with nothing in it. */
export const emptyAddress: AddressValue = Object.freeze({
  il: null,
  ilce: null,
  mahalle: null,
  sokak: "",
  binaNo: "",
  daire: "",
  postaKodu: "",
});

const clean = (text: string | null | undefined) => (text ?? "").trim().replace(/\s+/g, " ");

/** A Turkish posta kodu as typed or pasted: digits only, at most five ("16 110" → "16110"). */
export function normalizePostaKodu(text: string): string {
  return text.replace(/\D/g, "").slice(0, 5);
}

/**
 * The value after one part changed. Choosing another il empties ilçe and
 * mahalle, choosing another ilçe empties mahalle (an unchanged choice keeps
 * its children); the typed parts stay. The posta kodu is normalised.
 */
export function changeAddress(value: AddressValue, part: AddressPart, input: string | null): AddressValue {
  if (part === "il") {
    return input === value.il ? value : { ...value, il: input, ilce: null, mahalle: null };
  }
  if (part === "ilce") {
    return input === value.ilce ? value : { ...value, ilce: input, mahalle: null };
  }
  if (part === "mahalle") return { ...value, mahalle: input };
  const text = input ?? "";
  return { ...value, [part]: part === "postaKodu" ? normalizePostaKodu(text) : text };
}

// Words that end a street or a neighbourhood name, as they are written in
// full or short, mapped to the one short form the line uses.
const streetEndings: Record<string, string> = {
  sk: "Sok.",
  sok: "Sok.",
  sokak: "Sok.",
  sokağı: "Sok.",
  cd: "Cad.",
  cad: "Cad.",
  cadde: "Cad.",
  caddesi: "Cad.",
  blv: "Bul.",
  bul: "Bul.",
  bulvar: "Bul.",
  bulvarı: "Bul.",
};
const quarterEndings = new Set(["mh", "mah", "mahalle", "mahallesi"]);

const lastWord = (text: string) => {
  const at = text.lastIndexOf(" ");
  return { head: text.slice(0, at + 1), word: text.slice(at + 1) };
};
const endingKey = (word: string) => word.toLocaleLowerCase("tr").replace(/\.$/, "");

function quarterText(name: string | null | undefined) {
  const text = clean(name);
  if (!text) return "";
  const { head, word } = lastWord(text);
  return head && quarterEndings.has(endingKey(word)) ? `${head}Mah.` : `${text} Mah.`;
}

function streetText(sokak: string | null | undefined) {
  const text = clean(sokak);
  // A bare number is a numbered street: "12" → "12. Sok.".
  const numbered = text.match(/^(\d+)\.?$/);
  if (numbered) return `${numbered[1]}. Sok.`;
  const { head, word } = lastWord(text);
  const ending = streetEndings[endingKey(word)];
  return head && ending ? `${head}${ending}` : text;
}

// "No: 4", "no 4" and "No4" are written "4" before the label is added back.
function labelled(label: string, prefix: RegExp, text: string | null | undefined) {
  const bare = clean(text).replace(prefix, "");
  return bare ? `${label}: ${bare}` : "";
}

/**
 * The address as one line of Turkish: "Atatürk Mah. 12. Sok. No: 4 D: 3,
 * 16110 Nilüfer/Bursa". `names` gives the names behind the ids (the picker
 * passes them with every change). "Mah." is added to the mahalle and the
 * street's ending is shortened ("Sokak" → "Sok.", "Caddesi" → "Cad.");
 * a street that is only a number is a numbered sokak. Parts that are empty
 * or unnamed are left out; nothing at all gives "".
 */
export function formatAddress(value: Partial<AddressValue>, names: AddressNames = {}): string {
  const street = [
    quarterText(names.mahalle),
    streetText(value.sokak),
    labelled("No", /^no(?:\s*[:.]\s*|\s+|(?=\d))/i, value.binaNo),
    labelled("D", /^(?:d|da[iİ]re)(?:\s*[:.]\s*|\s+|(?=\d))/i, value.daire),
  ]
    .filter(Boolean)
    .join(" ");
  const il = clean(names.il);
  const ilce = clean(names.ilce);
  const place = ilce && il ? `${ilce}/${il}` : ilce || il;
  const locality = [normalizePostaKodu(value.postaKodu ?? ""), place].filter(Boolean).join(" ");
  return [street, locality].filter(Boolean).join(", ");
}

/** What `createOptionLoader` publishes: the options under one parent and how loading them went. */
export type OptionLoaderState<T> = {
  /** The parent the state belongs to; `null` while none is chosen. */
  parent: string | null;
  status: "idle" | "loading" | "ready" | "error";
  options: readonly T[];
};

/** What `createOptionLoader` returns. */
export type OptionLoader<T> = {
  /** Loads the options under `parent` (`null` is "none chosen"); an answer for an earlier parent is dropped. */
  show: (parent: string | null) => void;
  /** Loads the current parent again after a failure; nothing happens in any other state. */
  retry: () => void;
  /** The options already loaded for `parent`, if any. */
  peek: (parent: string) => readonly T[] | undefined;
  /** Drops pending answers, for when the owner goes away. */
  dispose: () => void;
};

/**
 * The loading behind the ilçe and mahalle pickers: `show(parent)` publishes
 * "loading" and then "ready" or "error" through `onChange`; lists that were
 * loaded are kept per parent, so going back to a parent does not load again;
 * only the last `show` is answered, whatever order the loads finish in. A
 * loader that throws before it returns a promise fails like a rejected one.
 */
export function createOptionLoader<T>(
  load: (parent: string) => Promise<readonly T[]> | readonly T[],
  onChange: (state: OptionLoaderState<T>) => void,
): OptionLoader<T> {
  const cache = new Map<string, readonly T[]>();
  let latest = 0;
  let current: OptionLoaderState<T> = { parent: null, status: "idle", options: [] };
  const publish = (state: OptionLoaderState<T>) => {
    current = state;
    onChange(state);
  };
  const start = (parent: string | null) => {
    const mine = ++latest;
    if (parent === null) return publish({ parent, status: "idle", options: [] });
    const kept = cache.get(parent);
    if (kept) return publish({ parent, status: "ready", options: kept });
    publish({ parent, status: "loading", options: [] });
    Promise.resolve()
      .then(() => load(parent))
      .then(
        (options) => {
          if (mine !== latest) return;
          cache.set(parent, options);
          publish({ parent, status: "ready", options });
        },
        () => {
          if (mine === latest) publish({ parent, status: "error", options: [] });
        },
      );
  };
  return {
    show: start,
    retry() {
      if (current.status === "error" && current.parent !== null) start(current.parent);
    },
    peek: (parent) => cache.get(parent),
    dispose() {
      latest++;
    },
  };
}
