import { describe, expect, it } from "vitest";
import { amountInWords, numberInWords } from "./number-words";

describe("numberInWords", () => {
  it("writes the words of a number apart, as in running text", () => {
    // The examples of the Turkish Language Association.
    expect(numberInWords(200)).toBe("iki yüz");
    expect(numberInWords(365)).toBe("üç yüz altmış beş");
    expect(numberInWords(1251)).toBe("bin iki yüz elli bir");
  });

  it("says yüz and bin without bir, and bir milyon with it", () => {
    expect(numberInWords(100)).toBe("yüz");
    expect(numberInWords(1000)).toBe("bin");
    expect(numberInWords(1101)).toBe("bin yüz bir");
    expect(numberInWords(21_000)).toBe("yirmi bir bin");
    expect(numberInWords(1_000_000)).toBe("bir milyon");
    expect(numberInWords(1_001_000)).toBe("bir milyon bin");
    expect(numberInWords(2_000_000_010)).toBe("iki milyar on");
  });

  it("knows zero, negative and very large numbers, and cuts a fraction off", () => {
    expect(numberInWords(0)).toBe("sıfır");
    expect(numberInWords(-0.4)).toBe("sıfır");
    expect(numberInWords(-15)).toBe("eksi on beş");
    expect(numberInWords(15.9)).toBe("on beş");
    expect(numberInWords(9_007_199_254_740_991)).toBe(
      "dokuz katrilyon yedi trilyon yüz doksan dokuz milyar iki yüz elli dört milyon yedi yüz kırk bin dokuz yüz doksan bir",
    );
    expect(numberInWords(5_000_000_000_000_000_000n)).toBe("beş kentilyon");
    expect(numberInWords(1251, { joined: true })).toBe("binikiyüzellibir");
  });

  it("gives every number up to ten thousand words of its own", () => {
    const said = new Set(Array.from({ length: 10_000 }, (_, n) => numberInWords(n)));
    expect(said.size).toBe(10_000);
  });
});

describe("amountInWords", () => {
  it("joins the words on commercial papers", () => {
    // The example of the Turkish Language Association, letter for letter.
    expect(amountInWords(650.35)).toBe("altıyüzelliTL,otuzbeşkr.");
    expect(amountInWords(1_250_000)).toBe("birmilyonikiyüzellibinTL");
  });

  it("writes them apart in running text", () => {
    expect(amountInWords(650.35, { joined: false })).toBe("altı yüz elli lira otuz beş kuruş");
    expect(amountInWords(20.5, { joined: false, unit: "avro", subunit: "sent" })).toBe(
      "yirmi avro elli sent",
    );
  });

  it("leaves a part out that is zero, but not both", () => {
    expect(amountInWords(0.05)).toBe("beşkr.");
    expect(amountInWords(3)).toBe("üçTL");
    expect(amountInWords(0)).toBe("sıfırTL");
    expect(amountInWords(-0.001)).toBe("sıfırTL");
  });

  it("rounds to hundredths as the amount beside it does", () => {
    expect(amountInWords(1.005)).toBe("birTL,birkr.");
    expect(amountInWords(0.1 + 0.2)).toBe("otuzkr.");
    expect(amountInWords(1.999)).toBe("ikiTL");
    expect(amountInWords(-12.4)).toBe("eksi onikiTL,kırkkr.");
  });

  it("gives no words rather than wrong ones", () => {
    expect(() => amountInWords(Number.NaN)).toThrow(RangeError);
    expect(() => amountInWords(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => amountInWords(1e15)).toThrow(RangeError);
    expect(() => numberInWords(Number.NaN)).toThrow(RangeError);
    expect(() => numberInWords(10n ** 21n)).toThrow(RangeError);
    expect(amountInWords(9_999_999_999_999.99)).toMatch(/^dokuztrilyon.*TL,doksandokuzkr\.$/);
  });
});
