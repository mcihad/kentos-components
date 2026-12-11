import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Rating } from "./rating";

describe("Rating", () => {
  it("says a result in words, and nothing to press", () => {
    const html = renderToStaticMarkup(<Rating label="Memnuniyet" value={4.3} count={1284} />);
    expect(html).toContain('aria-label="Memnuniyet: 5 üzerinden 4,3 (1.284 oy)"');
    expect(html).not.toContain("<input");
  });

  it("is a group of named radio buttons when it can be given", () => {
    const html = renderToStaticMarkup(<Rating label="Hizmet" value={2} onValueChange={() => {}} />);
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/type="radio"/g)).toHaveLength(5);
    expect(html).toContain('aria-label="5: Çok iyi"');
  });
});
