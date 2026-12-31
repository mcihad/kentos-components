import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CardContent } from "./card";

describe("CardContent", () => {
  it("keeps no room above and below a flush list, whose rows pad themselves", () => {
    const flush = renderToStaticMarkup(<CardContent flush />);
    for (const slot of ["record-list", "data-table", "entry-table"])
      expect(flush).toMatch(new RegExp(`has-\\[&gt;:is\\([^)]*\\[data-slot=${slot}\\][^)]*\\)\\]:py-0`));
    expect(flush).not.toContain("px-(--card-p)");
    expect(renderToStaticMarkup(<CardContent />)).not.toContain("has-[");
  });
});
