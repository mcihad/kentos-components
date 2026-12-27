import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RecordList, RecordRow } from "./record-list";

const row = (props: Partial<Parameters<typeof RecordRow>[0]>) =>
  renderToStaticMarkup(
    <RecordList>
      <RecordRow title="Kurumsal site" description="Sürüm 4.2" {...props} />
    </RecordList>,
  );

describe("RecordRow", () => {
  it("is one link to the record, named by its title, with an arrow at the end", () => {
    const html = row({ renderLink: (props) => <a href="/kurulumlar/1" {...props} /> });
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toMatch(/<a href="\/kurulumlar\/1"[^>]*>Kurumsal site<\/a>/);
    expect(html).toContain("lucide-chevron-right");
  });

  it("is a plain row without one", () => {
    const html = row({});
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("lucide-chevron-right");
    expect(html).not.toContain("hover:");
  });

  it("is one button that chooses the record, without the arrow of a page, and says which one is chosen", () => {
    const html = row({ onSelect: () => {}, trailing: "12 m" });
    expect(html).toMatch(/<button type="button" data-row-open=""[^>]*>Kurumsal site<\/button>/);
    expect(html).not.toContain("aria-current");
    expect(html).not.toContain("lucide-chevron-right");
    expect(row({ onSelect: () => {}, selected: true })).toMatch(/<button [^>]*aria-current="true"/);
  });

  it("has a number at the end of the line of its title, also a zero", () => {
    expect(row({ trailing: 0 })).toMatch(/data-slot="record-row-trailing"[^>]*>0<\/span>/);
    expect(row({})).not.toContain("record-row-trailing");
  });
});
