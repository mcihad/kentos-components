import { describe, expect, it } from "vitest";
import { closeStreamingMarkdown, openFence } from "./markdown-stream";

describe("openFence", () => {
  it("finds a fence left open", () => {
    expect(openFence("Örnek:\n```ts\nconst a = 1;")).toBe("```");
    expect(openFence("~~~~\nkod")).toBe("~~~~");
  });

  it("is null when every fence is closed", () => {
    expect(openFence("```\nkod\n```\nmetin")).toBeNull();
    expect(openFence("düz metin")).toBeNull();
  });

  it("closes only with a fence of the same kind and length", () => {
    expect(openFence("````\n```\nhâlâ kod")).toBe("````");
    expect(openFence("```\n~~~\n")).toBe("```");
  });
});

describe("closeStreamingMarkdown", () => {
  it("leaves complete text alone", () => {
    const text = "**Kalın** ve `kod`, [bağlantı](https://kentos.gov.tr).\n\n```\nx\n```";
    expect(closeStreamingMarkdown(text)).toBe(text);
  });

  it("closes an open code fence", () => {
    expect(closeStreamingMarkdown("```ts\nconst a")).toBe("```ts\nconst a\n```");
    expect(closeStreamingMarkdown("```ts\n")).toBe("```ts\n```");
  });

  it("closes an open code span and bold text", () => {
    expect(closeStreamingMarkdown("Komut: `pnpm ins")).toBe("Komut: `pnpm ins`");
    expect(closeStreamingMarkdown("Bu **önemli bir")).toBe("Bu **önemli bir**");
    expect(closeStreamingMarkdown("**a** ve **b")).toBe("**a** ve **b**");
  });

  it("ignores asterisks inside code spans", () => {
    expect(closeStreamingMarkdown("`a ** b` sonra")).toBe("`a ** b` sonra");
  });

  it("drops a bold marker with nothing after it yet", () => {
    expect(closeStreamingMarkdown("Sonuç: **")).toBe("Sonuç: ");
  });

  it("shows a link as its text until the address is complete", () => {
    expect(closeStreamingMarkdown("Bkz. [yönetmelik](https://mevz")).toBe("Bkz. yönetmelik");
    expect(closeStreamingMarkdown("Bkz. [yönet")).toBe("Bkz. yönet");
  });

  it("looks only at the last paragraph for inline marks", () => {
    expect(closeStreamingMarkdown("Bir `tek\n\nYeni paragraf")).toBe("Bir `tek\n\nYeni paragraf");
  });
});
