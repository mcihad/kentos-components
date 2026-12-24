import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActionSheetItem } from "./action-sheet";

describe("ActionSheetItem", () => {
  it("switches off a link too, which knows no `disabled`", () => {
    const link = (disabled: boolean) =>
      renderToStaticMarkup(
        <ActionSheetItem keepOpen asChild disabled={disabled} label="Arşivlenen projeler">
          <a href="/arsiv">3</a>
        </ActionSheetItem>,
      ).match(/^<a[^>]*>/)?.[0] ?? "";
    expect(link(true)).toContain('aria-disabled="true"');
    expect(link(true)).toContain('tabindex="-1"');
    expect(link(true)).not.toContain('disabled=""');
    expect(link(false)).toContain('href="/arsiv"');
    expect(link(false)).not.toMatch(/disabled="|tabindex/);
  });

  it("leaves `disabled` to a button", () => {
    const button = renderToStaticMarkup(<ActionSheetItem keepOpen disabled label="Sil" />);
    expect(button).toMatch(/^<button[^>]* disabled=""/);
    expect(button).not.toContain('aria-disabled="');
  });
});
