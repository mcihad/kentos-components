import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CardContent } from "./card";

describe("CardContent", () => {
  it("keeps no room above and below a flush list, whose rows pad themselves", () => {
    const flush = renderToStaticMarkup(<CardContent flush />);
    expect(flush).toContain("has-[&gt;[data-slot=record-list]]:py-0");
    expect(flush).toContain("has-[&gt;[data-slot=data-table]]:py-0");
    expect(flush).not.toContain("px-(--card-p)");
    expect(renderToStaticMarkup(<CardContent />)).not.toContain("has-[");
  });
});
