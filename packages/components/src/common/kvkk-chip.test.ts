import { describe, expect, it } from "vitest";
import { kvkkArticleTitle } from "./kvkk-chip";

describe("kvkkArticleTitle", () => {
  it("names articles and the grounds of article 5", () => {
    expect(kvkkArticleTitle("12")).toBe("Veri güvenliğine ilişkin yükümlülükler");
    expect(kvkkArticleTitle("5/2-ç")).toBe("Veri sorumlusunun hukuki yükümlülüğünü yerine getirmesi");
    expect(kvkkArticleTitle("5/1")).toBe("İlgili kişinin açık rızası");
  });

  it("accepts the usual ways of writing a reference", () => {
    const ground = "Sözleşmenin kurulması veya ifasıyla doğrudan doğruya ilgili olması";
    expect(kvkkArticleTitle("5/2(c)")).toBe(ground);
    expect(kvkkArticleTitle("5/2c")).toBe(ground);
    expect(kvkkArticleTitle("m. 5/2-C")).toBe(ground);
    expect(kvkkArticleTitle("Madde 10")).toBe("Veri sorumlusunun aydınlatma yükümlülüğü");
  });

  it("falls back to the article's heading for a paragraph", () => {
    expect(kvkkArticleTitle("12/1")).toBe("Veri güvenliğine ilişkin yükümlülükler");
    expect(kvkkArticleTitle("6/3")).toBe("Özel nitelikli kişisel verilerin işlenme şartları");
  });

  it("is undefined for an unknown reference", () => {
    expect(kvkkArticleTitle("99")).toBeUndefined();
    expect(kvkkArticleTitle("5/2-g")).toBeUndefined();
  });
});
