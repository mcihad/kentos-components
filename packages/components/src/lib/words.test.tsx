import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { english } from "./english";
import { KitWords, sayTurkish, useKitWords } from "./words";

function Said({ word }: { word: string }) {
  return useKitWords()(word, "Merkez");
}

// That every word a component asks for is there in English is checked by scripts/kit-lint.mjs.
describe("the words of the components", () => {
  it("are Turkish until an application gives others", () => {
    expect(renderToStaticMarkup(<Said word="“{0}” ekle" />)).toBe("“Merkez” ekle");
    const other = (word: string) =>
      renderToStaticMarkup(
        <KitWords value={english}>
          <Said word={word} />
        </KitWords>,
      );
    expect(other("“{0}” ekle")).toBe("Add “Merkez”");
    // What nobody has translated is said as it is written.
    expect(other("Mahalle")).toBe("Mahalle");
    expect(sayTurkish("{0} sütun, {1} satır", 3, 2)).toBe("3 sütun, 2 satır");
  });
});
