// kit-lint-ignore-file hex-colour: the colour of a letter is a value, not a look
import { describe, expect, it } from "vitest";
import { cleanRichText, richTextLetters, richTextOf, richTextParts } from "./rich-text";

describe("cleanRichText", () => {
  const same = (html: string) => expect(cleanRichText(html)).toBe(html);

  it("leaves a text alone that it has written itself", () => {
    same(
      '<h1>Meclis kararı</h1><p style="text-align:center">Sayın <span data-token="[Ad soyad]"></span>,</p>',
    );
    same("<p>Bir <b>kalın <i>ve eğik</i></b> yazı, <u>altı</u> ve <s>üstü</s> çizili<br>ikinci satır</p>");
    same("<ul><li>Birinci</li><li>İkinci<ol><li>İçinde</li></ol></li></ul><hr>");
    same(
      '<table><thead><tr><th>Tür</th><th style="text-align:right">Tutar</th></tr></thead><tbody><tr><td colspan="2">Yok &amp; boş</td></tr></tbody></table>',
    );
    same(
      '<p><span style="color:#B4232A;font-size:12pt">Kırmızı</span> ve <mark>sarı</mark> <a href="https://ornek.gov.tr/?a=1&amp;b=2">bağlantı</a></p>',
    );
  });

  it("writes what a browser leaves behind as everybody else does", () => {
    expect(cleanRichText("<div>Bir</div><div><br></div><div>İki <strong>üç</strong></div>")).toBe(
      "<p>Bir</p><p><br></p><p>İki <b>üç</b></p>",
    );
    expect(cleanRichText('<p><span style="color: rgb(180, 35, 42); font-weight: bold;">a</span></p>')).toBe(
      '<p><span style="color:#B4232A"><b>a</b></span></p>',
    );
    expect(cleanRichText('<p align="right">a</p><p style="text-align: left;">b</p>')).toBe(
      '<p style="text-align:right">a</p><p>b</p>',
    );
    expect(cleanRichText('<p><font size="5" color="#ff0000" face="Arial">a</font></p>')).toBe(
      '<p><span style="color:#FF0000;font-size:18pt;font-family:Arial">a</span></p>',
    );
    expect(cleanRichText("<p>a<b></b><span> </span>b</p>")).toBe("<p>a b</p>");
    expect(cleanRichText("yalnız yazı")).toBe("<p>yalnız yazı</p>");
  });

  it("lets nothing in that a page has no use for", () => {
    expect(cleanRichText('<p onclick="x()">a<script>alert(1)</script><img src=x onerror="y()">b</p>')).toBe(
      "<p>ab</p>",
    );
    expect(cleanRichText('<a href="javascript:alert(1)">a</a>')).toBe("<p>a</p>");
    expect(
      cleanRichText('<p style="position:fixed;background:url(x)">a</p><style>p{color:red}</style>'),
    ).toBe("<p>a</p>");
    expect(cleanRichText('<span style="color:expression(alert(1))">a</span>')).toBe("<p>a</p>");
    expect(cleanRichText("<!-- StartFragment --><p>a < b && c</p><!--")).toBe("<p>a &lt; b &amp;&amp; c</p>");
    expect(cleanRichText('<span data-token="&quot;><b>x"></span>')).toBe(
      '<p><span data-token="&quot;&gt;&lt;b&gt;x"></span></p>',
    );
  });

  it("reads what a word processor puts on the clipboard", () => {
    const pasted =
      '<html><head><style>.x{}</style></head><body><!--StartFragment--><div class="x"><p class="MsoNormal"><b><span lang="TR" style="font-size:12.0pt">Konu:</span></b><span lang="TR"> Ruhsat<o:p></o:p></span></p><p class="MsoNormal">Metin</p></div><!--EndFragment--></body></html>';
    expect(cleanRichText(pasted)).toBe(
      '<p><b><span style="font-size:12pt">Konu:</span></b> Ruhsat</p><p>Metin</p>',
    );
  });

  it("closes what is left open", () => {
    expect(cleanRichText("<p>Bir<p>İki <b>üç")).toBe("<p>Bir</p><p>İki <b>üç</b></p>");
    expect(cleanRichText("<table><tr><td>1<td>2<tr><td>3</table>")).toBe(
      "<table><tr><td>1</td><td>2</td></tr><tr><td>3</td></tr></table>",
    );
  });
});

describe("a formatted text without a browser", () => {
  const letter = '<p>Sayın <span data-token="[Ad]"></span>,</p><ul><li>Bir</li><li>İki</li></ul>';

  it("is read out as its letters", () => {
    expect(richTextLetters(letter, (id) => id.slice(1, -1))).toBe("Sayın Ad,\nBir\nİki");
  });

  it("is taken apart at its places and put together again", () => {
    const parts = richTextParts(letter);
    expect(parts).toEqual([
      { html: "<p>Sayın " },
      { id: "[Ad]" },
      { html: ",</p><ul><li>Bir</li><li>İki</li></ul>" },
    ]);
    expect(richTextOf(parts)).toBe(letter);
    expect(richTextParts("")).toEqual([]);
  });
});
