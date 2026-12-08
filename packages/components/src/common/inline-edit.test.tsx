import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { checkInlineEdit, InlineEdit, inlineEditKeyAction, saveInlineEdit } from "./inline-edit";

const nothing = () => {};

describe("checkInlineEdit", () => {
  it("trims the draft and hands it on", () => {
    expect(checkInlineEdit("  Ayşe Yılmaz \n", "Ali")).toEqual({ status: "ready", value: "Ayşe Yılmaz" });
  });

  it("does not save a draft equal to the current value", () => {
    expect(checkInlineEdit("Ali", "Ali")).toEqual({ status: "unchanged" });
    expect(checkInlineEdit(" Ali ", "Ali")).toEqual({ status: "unchanged" });
  });

  it("lets validate refuse the trimmed value with its sentence", () => {
    const validate = vi.fn((v: string) => (v.length < 3 ? "En az 3 karakter yazın." : null));
    expect(checkInlineEdit("  ab ", "Ali", validate)).toEqual({
      status: "invalid",
      message: "En az 3 karakter yazın.",
    });
    expect(validate).toHaveBeenCalledWith("ab");
    expect(checkInlineEdit("abc", "Ali", validate)).toEqual({ status: "ready", value: "abc" });
  });

  it("validates even when the value did not change (an empty value can be refused)", () => {
    expect(checkInlineEdit("", "", (v) => (v ? null : "Boş olamaz."))).toEqual({
      status: "invalid",
      message: "Boş olamaz.",
    });
  });

  it("accepts an undefined result from validate", () => {
    expect(checkInlineEdit("x", "y", () => undefined)).toEqual({ status: "ready", value: "x" });
  });
});

describe("saveInlineEdit", () => {
  it("is true when onSave returns or its promise resolves", async () => {
    const sync = vi.fn();
    expect(await saveInlineEdit("a", sync)).toBe(true);
    expect(sync).toHaveBeenCalledWith("a");
    expect(await saveInlineEdit("a", () => Promise.resolve({ ok: true }))).toBe(true);
  });

  it("is false when onSave rejects or throws", async () => {
    expect(await saveInlineEdit("a", () => Promise.reject(new Error("offline")))).toBe(false);
    expect(
      await saveInlineEdit("a", () => {
        throw new Error("bad");
      }),
    ).toBe(false);
  });
});

describe("inlineEditKeyAction", () => {
  it("saves on Enter and cancels on Escape in a single-line field", () => {
    expect(inlineEditKeyAction({ key: "Enter" })).toBe("save");
    expect(inlineEditKeyAction({ key: "Escape" })).toBe("cancel");
    expect(inlineEditKeyAction({ key: "a" })).toBeNull();
  });

  it("in a multi-line field Enter is a new line; Ctrl or Cmd with Enter saves", () => {
    expect(inlineEditKeyAction({ key: "Enter" }, true)).toBeNull();
    expect(inlineEditKeyAction({ key: "Enter", ctrlKey: true }, true)).toBe("save");
    expect(inlineEditKeyAction({ key: "Enter", metaKey: true }, true)).toBe("save");
    expect(inlineEditKeyAction({ key: "Escape" }, true)).toBe("cancel");
  });

  it("does nothing while an input method is composing", () => {
    expect(inlineEditKeyAction({ key: "Enter", isComposing: true })).toBeNull();
    expect(inlineEditKeyAction({ key: "Escape", isComposing: true })).toBeNull();
  });
});

describe("InlineEdit", () => {
  it("shows the value and a pencil named after the label", () => {
    const html = renderToStaticMarkup(<InlineEdit label="Telefon" value="0532 111 22 33" onSave={nothing} />);
    expect(html).toContain("0532 111 22 33");
    expect(html).toContain('aria-label="Telefon düzenle"');
    expect(html).not.toContain("<input");
  });

  it("reveals the pencil on hover only for a mouse, never on touch", () => {
    const html = renderToStaticMarkup(<InlineEdit label="Ad" value="Ayşe" onSave={nothing} />);
    const pencil = html.match(/<button[^>]*>/)?.[0] ?? "";
    expect(pencil).toContain("pointer-fine:opacity-0");
    expect(pencil).toContain("pointer-fine:group-hover/inline-edit:opacity-100");
    expect(pencil).toContain("pointer-fine:group-focus-within/inline-edit:opacity-100");
    // A 24px button with a 40px hit area.
    expect(pencil).toContain("after:-inset-2");
    // No hover-only class without the pointer-fine guard.
    expect(pencil).not.toMatch(/(?<!pointer-fine:)(?<!-)opacity-0/);
  });

  it("shows a muted placeholder for an empty value", () => {
    const html = renderToStaticMarkup(<InlineEdit label="Adres" value="" onSave={nothing} />);
    expect(html).toContain("Boş");
    expect(html).toContain("text-subtle");
    const custom = renderToStaticMarkup(
      <InlineEdit label="Adres" value="" emptyText="Girilmedi" onSave={nothing} />,
    );
    expect(custom).toContain("Girilmedi");
  });

  it("shows display instead of the raw value", () => {
    const html = renderToStaticMarkup(
      <InlineEdit label="Tutar" value="1250" display={<b>1.250,00 ₺</b>} onSave={nothing} />,
    );
    expect(html).toContain("<b>1.250,00 ₺</b>");
    expect(html).not.toContain(">1250<");
  });

  it("keeps line breaks of a multi-line value", () => {
    const html = renderToStaticMarkup(
      <InlineEdit label="Adres" value={"Sokak 1\nDaire 2"} multiline onSave={nothing} />,
    );
    expect(html).toContain("whitespace-pre-line");
  });

  it("readOnly drops the pencil, even when editing is requested", () => {
    const html = renderToStaticMarkup(
      <InlineEdit label="Ad" value="Ayşe" readOnly defaultEditing onSave={nothing} />,
    );
    expect(html).not.toContain("<button");
    expect(html).not.toContain("<input");
    expect(html).toContain("Ayşe");
  });

  it("starts in edit mode with defaultEditing: a labelled input, save and cancel at touch size", () => {
    const html = renderToStaticMarkup(
      <InlineEdit label="Telefon" value="0532" defaultEditing type="tel" inputMode="tel" onSave={nothing} />,
    );
    const input = html.match(/<input[^>]*>/)?.[0] ?? "";
    expect(input).toContain('aria-label="Telefon"');
    expect(input).toContain('value="0532"');
    expect(input).toContain('type="tel"');
    expect(input).toContain('inputMode="tel"');
    expect(html).toContain('aria-label="Kaydet"');
    expect(html).toContain('aria-label="Vazgeç"');
    expect(html).toContain("<legend");
    // Icon buttons: 40px on phones.
    expect(html.match(/size-\[max\(var\(--control-h-md\),2\.5rem\)\]/g)).toHaveLength(2);
    expect(html).not.toContain("düzenle");
  });

  it("uses a textarea when multiline", () => {
    const html = renderToStaticMarkup(
      <InlineEdit label="Adres" value="Sokak 1" multiline rows={3} defaultEditing onSave={nothing} />,
    );
    expect(html).toContain("<textarea");
    expect(html).toContain("Sokak 1</textarea>");
    expect(html).not.toContain("<input");
  });

  it("is controlled by editing", () => {
    const closed = renderToStaticMarkup(
      <InlineEdit label="Ad" value="Ayşe" editing={false} defaultEditing onSave={nothing} />,
    );
    expect(closed).not.toContain("<input");
    const open = renderToStaticMarkup(<InlineEdit label="Ad" value="Ayşe" editing onSave={nothing} />);
    expect(open).toContain("<input");
  });

  it("keeps its own value when none is given", () => {
    const html = renderToStaticMarkup(<InlineEdit label="Ad" defaultValue="Mehmet" onSave={nothing} />);
    expect(html).toContain("Mehmet");
  });

  it("takes other texts, className and native props", () => {
    const html = renderToStaticMarkup(
      <InlineEdit
        label="Name"
        value="Ann"
        defaultEditing
        saveLabel="Save"
        cancelLabel="Cancel"
        className="max-w-xs"
        data-testid="edit"
        onSave={nothing}
      />,
    );
    expect(html).toContain('aria-label="Save"');
    expect(html).toContain('aria-label="Cancel"');
    expect(html).toContain("max-w-xs");
    expect(html).toContain('data-testid="edit"');
    const pencil = renderToStaticMarkup(
      <InlineEdit label="Name" value="Ann" editLabel={(n) => `Edit ${n}`} onSave={nothing} />,
    );
    expect(pencil).toContain('aria-label="Edit Name"');
  });
});
