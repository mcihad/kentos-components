import { describe, expect, it } from "vitest";
import { formatArticles, highestSeverity } from "./legal-chip";

describe("formatArticles", () => {
  it("cites articles in Turkish", () => {
    expect(formatArticles([{ article: "75" }])).toBe("m. 75");
    expect(formatArticles([{ article: "75" }, { article: " 5/2-ç " }])).toBe("m. 75, 5/2-ç");
  });

  it("shortens to max and counts the rest", () => {
    const four = ["75", "80", "81", "Geçici 3"].map((article) => ({ article }));
    expect(formatArticles(four, 2)).toBe("m. 75, 80 +2");
    expect(formatArticles(four, 0)).toBe("m. 75 +3");
    expect(formatArticles(four)).toBe("m. 75, 80, 81, Geçici m. 3");
  });

  it("cites added and temporary articles with their own m.", () => {
    expect(formatArticles([{ article: "Geçici 3" }])).toBe("Geçici m. 3");
    expect(formatArticles([{ article: "75" }, { article: "Ek madde 2" }, { article: "80" }])).toBe(
      "m. 75, Ek m. 2, m. 80",
    );
  });

  it("is empty without articles", () => {
    expect(formatArticles([])).toBe("");
  });
});

describe("highestSeverity", () => {
  it("picks the most severe level", () => {
    expect(highestSeverity(["medium", undefined, "high", "low"])).toBe("high");
    expect(highestSeverity(["critical", "medium"])).toBe("critical");
  });

  it("is low when nothing is set", () => {
    expect(highestSeverity([])).toBe("low");
    expect(highestSeverity([undefined])).toBe("low");
  });
});
