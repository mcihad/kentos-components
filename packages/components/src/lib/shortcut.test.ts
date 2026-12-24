// kit-lint-ignore-file apple-keys: what the keys of an Apple keyboard are called is tested here
import { describe, expect, it } from "vitest";
import { ariaShortcut, formatShortcut, matchesShortcut, typesText } from "./shortcut";

function key(
  value: string,
  held: { ctrl?: boolean; meta?: boolean; alt?: boolean; shift?: boolean; code?: string } = {},
) {
  return {
    key: value,
    code: held.code ?? "",
    ctrlKey: held.ctrl ?? false,
    metaKey: held.meta ?? false,
    altKey: held.alt ?? false,
    shiftKey: held.shift ?? false,
  };
}

describe("matchesShortcut", () => {
  it("takes ⌘ and Ctrl for mod, and nothing extra", () => {
    expect(matchesShortcut(key("k", { meta: true }), "mod+k")).toBe(true);
    expect(matchesShortcut(key("k", { ctrl: true }), "mod+k")).toBe(true);
    expect(matchesShortcut(key("k"), "mod+k")).toBe(false);
    expect(matchesShortcut(key("k", { ctrl: true }), "k")).toBe(false);
    expect(matchesShortcut(key("K", { ctrl: true, shift: true }), "mod+k")).toBe(false);
    expect(matchesShortcut(key("C", { meta: true, shift: true }), "shift+mod+c")).toBe(true);
  });

  it("knows named keys and their short spellings", () => {
    expect(matchesShortcut(key("Enter"), "enter")).toBe(true);
    expect(matchesShortcut(key("Enter", { ctrl: true }), "mod+enter")).toBe(true);
    expect(matchesShortcut(key("Enter", { shift: true }), "enter")).toBe(false);
    expect(matchesShortcut(key("Escape"), "esc")).toBe(true);
    expect(matchesShortcut(key("ArrowUp", { alt: true }), "alt+up")).toBe(true);
    expect(matchesShortcut(key(" "), "space")).toBe(true);
  });

  it("works on Turkish and other layouts", () => {
    // "/" is Shift+7 on a Turkish keyboard.
    expect(matchesShortcut(key("/", { shift: true }), "/")).toBe(true);
    expect(matchesShortcut(key("İ", { ctrl: true, shift: true }), "mod+shift+i")).toBe(true);
    // Alt composes another character on macOS; Shift does on digits.
    expect(matchesShortcut(key("Dead", { alt: true, code: "KeyN" }), "alt+n")).toBe(true);
    expect(matchesShortcut(key("!", { shift: true, code: "Digit1" }), "shift+1")).toBe(true);
    expect(matchesShortcut(key("+", { ctrl: true }), "mod++")).toBe(true);
    expect(matchesShortcut(key("+", { shift: true }), "+")).toBe(true);
  });

  it("never matches an empty shortcut", () => {
    expect(matchesShortcut(key(""), "")).toBe(false);
  });
});

describe("shortcut texts", () => {
  it("writes keycaps", () => {
    expect(formatShortcut("mod+k", true)).toBe("⌘K");
    expect(formatShortcut("mod+shift+c", true)).toBe("⇧⌘C");
    expect(formatShortcut("alt+n", true)).toBe("⌥N");
    expect(formatShortcut("mod+i", true)).toBe("⌘İ");
    expect(formatShortcut("mod+k", false)).toBe("Ctrl+K");
    expect(formatShortcut("mod+shift+c", false)).toBe("Ctrl+Shift+C");
    expect(formatShortcut("alt+n", false)).toBe("Alt+N");
    for (const apple of [true, false]) {
      expect(formatShortcut("enter", apple)).toBe("↵");
      expect(formatShortcut("escape", apple)).toBe("Esc");
      expect(formatShortcut("/", apple)).toBe("/");
      expect(formatShortcut("f2", apple)).toBe("F2");
    }
  });

  it("writes aria-keyshortcuts", () => {
    expect(ariaShortcut("mod+enter")).toBe("Control+Enter Meta+Enter");
    expect(ariaShortcut("shift+up")).toBe("Shift+ArrowUp");
    expect(ariaShortcut("mod++")).toBe("Control+Plus Meta+Plus");
    expect(ariaShortcut("/")).toBe("/");
  });

  it("tells typed characters from commands", () => {
    expect(typesText("/")).toBe(true);
    expect(typesText("shift+k")).toBe(true);
    expect(typesText("space")).toBe(true);
    expect(typesText("mod+k")).toBe(false);
    expect(typesText("enter")).toBe(false);
  });
});
