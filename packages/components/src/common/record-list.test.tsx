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
    expect(html).not.toContain("lucide-chevron-right");
    expect(html).not.toContain("hover:");
  });
});
