// Runs synchronously in <head> so the saved appearance is applied before first
// paint. Mirrors lib/theme.ts (settle, sanitize, classesOf); keep them in step.
//
//   <script src="/theme-init.js" data-storage-key="kentos-appearance"></script>
//
// The tag says what configureAppearance() is told: data-storage-key,
// data-legacy-key, data-brand-color="#7a1f3d", and in JSON data-defaults
// ('{"density":"compact"}') and data-choices ('{"accent":["brand"]}').
(() => {
  const root = document.documentElement;
  const { storageKey, legacyKey, brandColor, defaults, choices } = document.currentScript?.dataset ?? {};
  const key = storageKey || "kentos-appearance";
  const parse = (json) => {
    try {
      return JSON.parse(json) || {};
    } catch {
      return {};
    }
  };
  const own = parse(defaults);
  const offered = parse(choices);
  let brand = brandColor;
  let a = {};
  try {
    // The copy of a colour that the application learned from its server (setBrandColor) comes first.
    brand = localStorage.getItem(`${key}-brand`) || brand;
    const stored = localStorage.getItem(key);
    if (stored) a = parse(stored);
    else if (legacyKey) {
      const legacy = localStorage.getItem(legacyKey);
      if (legacy === "dark" || legacy === "light") a = { mode: legacy };
    }
  } catch {
    // Storage may be unavailable (private mode); use the defaults.
  }
  if (brand) root.style.setProperty("--brand-seed", brand);
  // The user's value, else what the application starts with, of what it offers.
  const pick = (name, every, fallback) => {
    const some = Array.isArray(offered[name]) ? every.filter((v) => offered[name].includes(v)) : every;
    const list = some.length ? some : [fallback];
    const start = own[name] ?? (name === "accent" && brand ? "brand" : fallback);
    // Up to 0.4.0 the copy held every part, touched or not: what is as in the kit there was not chosen.
    const chosen = a.partial || a[name] !== fallback ? a[name] : undefined;
    return [chosen, start].find((v) => list.includes(v)) ?? list[0];
  };
  const mode = pick("mode", ["light", "dark", "system"], "system");
  const dark =
    mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const scopes = [
    ["font", "font", ["jakarta", "inter", "plex"], "jakarta"],
    ["mono", "mono", ["jetbrains", "fira", "plex", "system"], "jetbrains"],
    ["textSize", "textsize", ["small", "standard", "large", "larger"], "standard"],
    ["density", "density", ["compact", "standard", "roomy"], "standard"],
    ["radius", "radius", ["square", "tight", "moderate", "soft"], "moderate"],
    ["accent", "accent", ["brand", "navy", "teal", "violet", "green", "amber", "neutral"], "navy"],
    ["elevation", "elevation", ["flat", "bordered", "raised"], "bordered"],
  ];
  for (const [name, scope, every, fallback] of scopes) {
    const value = pick(name, every, fallback);
    if (value !== fallback) root.classList.add(`${scope}-${value}`);
  }
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
})();
