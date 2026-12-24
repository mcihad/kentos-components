import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { english } from "../lib/english";
import { KitWords } from "../lib/words";
import { TooltipProvider } from "../ui/tooltip";
import { TagBadge, type TagBadgeProps, TagList, type TagListItem } from "./tag-badge";
import { TagColorPicker } from "./tag-color-picker";

const tag = (props: Partial<TagBadgeProps>) =>
  renderToStaticMarkup(
    <TooltipProvider>
      <TagBadge name="üretim" {...props} />
    </TooltipProvider>,
  );

describe("TagBadge", () => {
  it("has the colour that people gave it, and is grey without one", () => {
    expect(tag({ color: "red" })).toContain("--tag-tone:var(--tag-red)");
    expect(tag({})).toContain("--tag-tone:var(--tag-gray)");
  });

  it("is plain text without anything to do, and no tab stop while its name is whole", () => {
    const html = tag({});
    expect(html).not.toMatch(/<(a|button)\b/);
    expect(html).not.toContain("tabindex");
  });

  it("is a link or a button that is called like the tag", () => {
    expect(tag({ renderLink: (props) => <a href="/etiketler/1" {...props} /> })).toMatch(
      /<a href="\/etiketler\/1"[^>]*>üretim<\/a>/,
    );
    expect(tag({ onClick: () => {} })).toMatch(/<button type="button"[^>]*>üretim<\/button>/);
  });

  it("keeps the button that removes it beside the link, not in it", () => {
    const html = tag({ renderLink: (props) => <a href="/etiketler/1" {...props} />, onRemove: () => {} });
    expect(html).toMatch(
      /<a [^>]*>üretim<\/a><\/span><button type="button" aria-label="üretim etiketini kaldır"/,
    );
  });
});

describe("TagList", () => {
  const list = (tags: readonly TagListItem[], max?: number) =>
    renderToStaticMarkup(
      <TooltipProvider>
        <TagList tags={tags} max={max} />
      </TooltipProvider>,
    );
  const five = ["üretim", "yedek", "eski", "test", "web"].map((name) => ({ name }));

  it("draws no more than max, and names the others", () => {
    const html = list(five, 2);
    expect(html.match(/data-slot="tag-badge"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="3 etiket daha: eski, test, web"');
    expect(html).toContain(">+3<");
  });

  it("has no counter to read where all are shown", () => {
    const html = list(five);
    expect(html.match(/data-slot="tag-badge"/g)).toHaveLength(5);
    expect(html).not.toContain("etiket daha");
    expect(html).not.toContain(">+");
  });

  it("is nothing without tags", () => {
    expect(list([])).toBe("");
  });

  it("passes nothing of a record on to the page but what a tag has", () => {
    const record = { id: 4, name: "üretim", color: "red", version: 7 } as const;
    expect(list([record])).not.toMatch(/version|id="4"/);
  });
});

describe("TagColorPicker", () => {
  const picker = (
    <TagColorPicker value="teal" onValueChange={() => {}} colors={["gray", "teal"]} name="renk" />
  );

  it("is a group of radio buttons, each with the name of its colour", () => {
    const html = renderToStaticMarkup(picker);
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Renk"');
    expect(html.match(/type="radio"/g)).toHaveLength(2);
    expect(html).toMatch(/checked="" value="teal"|value="teal" checked=""/);
    expect(html).toContain("Gri");
    expect(html).toContain("Turkuaz");
  });

  it("speaks the language of the application", () => {
    const html = renderToStaticMarkup(<KitWords value={english}>{picker}</KitWords>);
    expect(html).toContain("Teal");
    expect(html).not.toContain("Turkuaz");
  });
});
