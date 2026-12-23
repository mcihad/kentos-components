import { describe, expect, it } from "vitest";
import { highlightLines, languageOf } from "./highlight";

const kinds = (line: string, lang: Parameters<typeof highlightLines>[1]) =>
  highlightLines(line, lang)[0]
    ?.filter((t) => t.kind !== "plain")
    .map((t) => `${t.kind}:${t.text}`);

describe("languageOf", () => {
  it("maps extensions and names", () => {
    expect(languageOf("src/api/client.ts")).toBe("ts");
    expect(languageOf("Program.cs")).toBe("csharp");
    expect(languageOf("c#")).toBe("csharp");
    expect(languageOf("golang")).toBe("go");
    expect(languageOf("app.py")).toBe("python");
    expect(languageOf("data.json")).toBe("json");
    expect(languageOf("lib/main.dart")).toBe("dart");
    expect(languageOf("Main.kt")).toBe("kotlin");
    expect(languageOf("lib.rs")).toBe("rust");
    expect(languageOf("App.java")).toBe("java");
    expect(languageOf("compose.yml")).toBe("yaml");
    expect(languageOf(".env")).toBe("ini");
    expect(languageOf("App.csproj")).toBe("xml");
    expect(languageOf("README")).toBe("plain");
    expect(languageOf(undefined)).toBe("plain");
  });
});

describe("highlightLines", () => {
  it("colours keywords, strings, numbers and comments", () => {
    expect(kinds('const n = 42; // "x"', "ts")).toEqual(["keyword:const", "number:42", 'comment:// "x"']);
    expect(kinds("if x is None: return 'a'", "python")).toEqual([
      "keyword:if",
      "keyword:is",
      "literal:None",
      "keyword:return",
      "string:'a'",
    ]);
  });

  it("keeps escaped quotes inside strings", () => {
    expect(kinds('var s = "a\\"b";', "csharp")).toEqual(["keyword:var", 'string:"a\\"b"']);
  });

  it("marks JSON keys apart from string values", () => {
    expect(kinds('{"id": "abc", "n": 1, "ok": true}', "json")).toEqual([
      'type:"id"',
      'string:"abc"',
      'type:"n"',
      "number:1",
      'type:"ok"',
      "literal:true",
    ]);
  });

  it("carries block comments across lines", () => {
    const lines = highlightLines("a /* start\nstill\nend */ b", "js");
    expect(lines[1]).toEqual([{ kind: "comment", text: "still" }]);
    expect(lines[2]?.[0]).toEqual({ kind: "comment", text: "end */" });
  });

  it("does not read digits inside names as numbers", () => {
    expect(kinds("value2 = x1", "python")).toEqual([]);
  });

  it("reads the keywords of Dart, Java, Kotlin and Rust", () => {
    expect(kinds("final name = await load();", "dart")).toEqual(["keyword:final", "keyword:await"]);
    expect(kinds("public record Order(int id) {}", "java")).toEqual([
      "keyword:public",
      "keyword:record",
      "type:Order",
      "keyword:int",
    ]);
    expect(kinds("suspend fun load(): Result", "kotlin")).toEqual([
      "keyword:suspend",
      "keyword:fun",
      "type:Result",
    ]);
  });

  it("tells a Rust lifetime from a character", () => {
    expect(kinds("fn name<'a>(x: &'a str, c: char) -> 'z'", "rust")).toEqual([
      "keyword:fn",
      "type:'a",
      "type:'a",
      "string:'z'",
    ]);
  });

  it("marks the keys of YAML and INI and keeps apostrophes and # in values", () => {
    expect(kinds('  - image: "izci:1.4" # son sürüm', "yaml")).toEqual([
      "type:image",
      'string:"izci:1.4"',
      "comment:# son sürüm",
    ]);
    expect(kinds("title: Kaydet'e basın #3", "yaml")).toEqual(["type:title", "comment:#3"]);
    expect(kinds("url: http://x/#top", "yaml")).toEqual(["type:url"]);
    expect(kinds("IZCI_PORT=5300", "ini")).toEqual(["type:IZCI_PORT", "number:5300"]);
    expect(kinds("[server]", "ini")).toEqual(["type:[server]"]);
  });

  it("colours XML tags and attributes, not the text between them", () => {
    expect(kinds(`<item id="3">Ayşe'nin kaydı 5</item>`, "xml")).toEqual([
      "keyword:<item",
      "type:id",
      'string:"3"',
      "keyword:>",
      "keyword:</item>",
    ]);
    const lines = highlightLines("<!-- not\nsürüyor -->\n<a/>", "xml");
    expect(lines[1]).toEqual([{ kind: "comment", text: "sürüyor -->" }]);
    expect(lines[2]).toEqual([{ kind: "keyword", text: "<a/>" }]);
  });

  it("reads an HTTP message: its first line, its headers and the JSON it carries", () => {
    const lines = highlightLines('POST /run\nX-Key: 5 yıl\n\n{\n  "yil": 2026\n}', "http");
    expect(lines[0]).toEqual([
      { kind: "keyword", text: "POST" },
      { kind: "plain", text: " /run" },
    ]);
    // A header is a name and whatever follows it: a number in it is not one to look at.
    expect(lines[1]).toEqual([
      { kind: "type", text: "X-Key" },
      { kind: "plain", text: ": 5 yıl" },
    ]);
    expect(lines[2]).toEqual([]);
    expect(lines[4]?.map((t) => t.kind)).toEqual(["plain", "type", "plain", "number"]);
    expect(highlightLines("GET /\n\nmerhaba 5", "http")[2]).toEqual([{ kind: "plain", text: "merhaba 5" }]);
    expect(languageOf("http")).toBe("http");
  });

  it("leaves plain text alone", () => {
    expect(highlightLines("if 1", "plain")).toEqual([[{ kind: "plain", text: "if 1" }]]);
  });
});
