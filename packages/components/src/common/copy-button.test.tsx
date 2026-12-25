import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WholeWords } from "./copy-button";

/** The text with a "+" where the lines of a browser may not end. */
const joined = (text: string) =>
  renderToStaticMarkup(<WholeWords text={text} />)
    .replaceAll("</span>", "+")
    .replace(/<[^>]*>/g, "")
    .replaceAll("&lt;", "<")
    .replaceAll("&quot;", '"');

describe("WholeWords", () => {
  it("holds a word together behind each sign where a browser would end the line", () => {
    expect(joined("git push --force")).toBe("git push -+-+force");
    expect(joined("/srv/gunluk:/var")).toBe("/+srv/+gunluk:/+var");
    expect(joined("ara?q=1&sayfa=2")).toBe("ara?+q=1&amp;sayfa=2");
    expect(joined("--log-opt tag={{.Name}}")).toBe("-+-+log-+opt tag=+{+{.Name}+}+");
    // The next letters of the line can stand in another colour, and so in another text.
    expect(joined('"a"')).toBe('"a"+');
  });

  it("leaves a text without such a sign, and the spaces, as they are", () => {
    for (const text of ["", " ", "docker run", "registry.example.com:5000", "şifre_1 = 2 "]) {
      expect(renderToStaticMarkup(<WholeWords text={text} />)).toBe(text);
    }
  });
});
