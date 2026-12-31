import { beforeEach, describe, expect, it, vi } from "vitest";
import { type TableFileContent, type TableFileFormat, tableFile, tableFileName } from "./table-file";
import type { ZipEntry } from "./zip";

// The archive has its own test: here the files inside it are read as they were written.
const packed = vi.hoisted(() => ({ entries: [] as ZipEntry[] }));
vi.mock("./zip", () => ({
  zip: async (entries: ZipEntry[]) => {
    packed.entries = entries;
    return new Uint8Array();
  },
}));
beforeEach(() => {
  packed.entries = [];
});

const now = new Date(2026, 11, 21, 14, 5);
const table = (columns: string[], ...rows: TableFileContent["rows"]): TableFileContent => ({
  title: "Aboneler",
  columns,
  rows,
});
/** One file of an archive, by the end of its name. */
async function part(format: TableFileFormat, name: string, content: TableFileContent): Promise<string> {
  await tableFile(format, content, now);
  return String(packed.entries.find((entry) => entry.name.endsWith(name))?.content);
}
/** The lines of a text file, without the mark at its start. */
async function lines(format: "csv" | "txt", content: TableFileContent): Promise<string[]> {
  const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(
    await (await tableFile(format, content, now)).arrayBuffer(),
  );
  // Windows programs need the mark to read Turkish letters.
  expect(text.startsWith("\uFEFF")).toBe(true);
  expect(text.endsWith("\r\n")).toBe(true);
  return text.slice(1, -2).split("\r\n");
}
/** The texts of the workbook, in the order of their numbers. */
const shared = async (content: TableFileContent) =>
  [...(await part("xlsx", "sharedStrings.xml", content)).matchAll(/<t [^>]*>([^<]*)<\/t>/g)].map((m) => m[1]);

describe("an Excel workbook", () => {
  it("keeps numbers and dates as such, and codes with leading zeros as texts", async () => {
    const content = table(
      ["Sicil no", "Tüketim", "Son gün", "Kayıt"],
      ["00123", 12.5, "2026-12-31", new Date(2026, 11, 21, 12, 0)],
      ["00124", 3n, null, new Date(2026, 11, 22, 10, 0)],
    );
    const sheet = await part("xlsx", "sheet1.xml", content);
    expect(sheet).toContain(
      '<c r="A2" t="s"><v>4</v></c><c r="B2"><v>12.5</v></c><c r="C2" s="3"><v>46387</v></c>',
    );
    expect(sheet).toContain('<c r="D2" s="4"><v>46377.5</v></c>');
    // An empty value has no cell.
    expect(sheet).toContain('<c r="B3"><v>3</v></c><c r="D3" s="4">');
    expect(await shared(content)).toEqual(["Sicil no", "Tüketim", "Son gün", "Kayıt", "00123", "00124"]);
  });

  it("keeps its header row in place, with filters, and names the sheet after the table", async () => {
    const content = {
      ...table(["Ad", "Tür"], ["a", "b"]),
      title: "Su [aboneleri]: 2026/12 ve eski kayıtları",
    };
    const sheet = await part("xlsx", "sheet1.xml", content);
    expect(sheet).toContain('state="frozen"');
    expect(sheet).toContain('<autoFilter ref="A1:B2"/>');
    expect(await part("xlsx", "workbook.xml", content)).toContain(
      '<sheet name="Su aboneleri 2026 12 ve eski ka" ',
    );
  });

  it("is plain black on white: the header row is bold over a thin line", async () => {
    const styles = await part("xlsx", "styles.xml", table(["Ad"], ["a"]));
    expect(styles).toContain('<bottom style="thin"><color auto="1"/></bottom>');
    expect(styles).not.toMatch(/rgb=|theme=|solid/);
    const document = await part("ods", "content.xml", table(["Ad"], ["a"]));
    expect(document).toContain('fo:border-bottom="0.5pt solid #000000"');
    expect(document).not.toContain("background-color");
  });

  it("writes as a text what Excel cannot hold as a number or a date", async () => {
    const texts = await shared(
      table(["Değer"], ["1890-01-05"], [12345678901234567890n], ["ab_x0041_\u0007<&"], ["x".repeat(40_000)]),
    );
    expect(texts.slice(1, 4)).toEqual(["05.01.1890", "12345678901234567890", "ab_x005F_x0041_&lt;&amp;"]);
    expect(texts[4]).toHaveLength(32_767);
    expect(texts[4]?.endsWith("…")).toBe(true);
  });
});

describe("a spreadsheet", () => {
  it("is not made with more rows than a sheet has", async () => {
    const rows = Array<TableFileContent["rows"][number]>(1_048_576).fill(["a"]);
    for (const format of ["xlsx", "ods"] as const) {
      await expect(tableFile(format, { title: "Uzun", columns: ["Ad"], rows })).rejects.toThrow(
        "Bir çalışma sayfasına en çok 1.048.575 kayıt sığar.",
      );
    }
  });
});

describe("an OpenOffice spreadsheet", () => {
  it("starts with its type, unpacked, as the format wants", async () => {
    await tableFile("ods", table(["Ad"], ["a"]), now);
    expect(packed.entries[0]).toEqual({
      name: "mimetype",
      content: "application/vnd.oasis.opendocument.spreadsheet",
      stored: true,
    });
  });

  it("keeps numbers, dates, spaces, and line breaks", async () => {
    const content = await part(
      "ods",
      "content.xml",
      table(["Ad", "Tutar", "Gün"], ["İki  boşluk\nve satır", 1245.5, "2026-12-21"]),
    );
    expect(content).toContain("<text:p>İki<text:s/> boşluk</text:p><text:p>ve satır</text:p>");
    expect(content).toContain('office:value-type="float" office:value="1245.5"><text:p>1245,5</text:p>');
    expect(content).toContain('office:date-value="2026-12-21"><text:p>21.12.2026</text:p>');
    expect(content).toContain('table:target-range-address="&apos;Aboneler&apos;.A1:&apos;Aboneler&apos;.C2"');
  });
});

describe("CSV", () => {
  it("is what a Turkish Excel opens: semicolons, a decimal comma, days in Turkish order", async () => {
    expect(
      await lines(
        "csv",
        table(
          ["Ad", "Tutar", "Etkin", "Gün"],
          ['Ali; "Veli"', -1245.75, true, "2026-12-21"],
          ["Ayşe", 0.1, false, null],
        ),
      ),
    ).toEqual(["Ad;Tutar;Etkin;Gün", '"Ali; ""Veli""";-1245,75;Evet;21.12.2026', "Ayşe;0,1;Hayır;"]);
  });

  it("never lets a text run as a formula, and leaves phone numbers alone", async () => {
    expect(
      await lines("csv", table(["Metin"], ["=1+1"], ["@SUM(A1)"], ["-cmd|calc"], ["+90 346 221 01 10"])),
    ).toEqual(["Metin", "'=1+1", "'@SUM(A1)", "'-cmd|calc", "+90 346 221 01 10"]);
  });
});

describe("a text document", () => {
  it("has a heading and columns that line up, with the numbers to the right", async () => {
    expect(await lines("txt", table(["Ad", "Tüketim"], ["Ayşe Yılmaz", 48], ["Ali", 1245]))).toEqual([
      "Aboneler",
      "21.12.2026 14:05, 2 kayıt",
      "",
      "Ad           Tüketim",
      "-----------  -------",
      "Ayşe Yılmaz       48",
      "Ali             1245",
    ]);
  });

  it("goes on with a long value in the next line of its column", async () => {
    const text = "Yağmur suyu ızgarası tıkandığı için cadde boyunca su birikiyor ve kaldırıma çıkıyor.";
    expect((await lines("txt", table(["Açıklama", "No"], [text, 1], ["Kısa", 2]))).slice(4)).toEqual([
      `${"-".repeat(60)}  --`,
      `${"Yağmur suyu ızgarası tıkandığı için cadde boyunca su".padEnd(60)}   1`,
      "birikiyor ve kaldırıma çıkıyor.",
      "",
      `${"Kısa".padEnd(60)}   2`,
      "",
    ]);
  });
});

describe("dates", () => {
  it("show the time only where a column has one, and the seconds only where they say something", async () => {
    const day = new Date(2026, 11, 21);
    const [, row] = await lines(
      "csv",
      table(["Gün", "Saat", "Saniye"], [day, new Date(2026, 11, 21, 9, 5), new Date(2026, 11, 21, 9, 5, 7)]),
    );
    expect(row).toBe("21.12.2026;21.12.2026 09:05;21.12.2026 09:05:07");
  });

  it("come from the texts of JSON in the reader's time zone", async () => {
    const iso = "2026-12-21T06:30:00.123Z";
    const local = new Date(iso);
    const [, row] = await lines("csv", table(["Saat"], [iso]));
    expect(row?.slice(-5)).toBe(
      `${String(local.getHours()).padStart(2, "0")}:${String(local.getMinutes()).padStart(2, "0")}`,
    );
  });

  it("are none of the texts that only look like one", async () => {
    const texts = ["2026-12", "2026-12-21 toplantısı", "2026-02-30", "2026-02-30T10:00:00Z", "2026-13-01"];
    const more = ["2026-00-10", "2026-01-00", "2026-01-01T25:00", "0050-01-01"];
    const all = [...texts, ...more];
    expect(await lines("csv", table(["Metin"], ...all.map((text) => [text])))).toEqual(["Metin", ...all]);
    // The 29th of February exists in a leap year only.
    expect(await lines("csv", table(["Gün"], ["2028-02-29"], ["2026-02-29"]))).toEqual([
      "Gün",
      "29.02.2028",
      "2026-02-29",
    ]);
  });
});

describe("tableFileName", () => {
  it("is safe on every system and carries the day", () => {
    expect(tableFileName("Su aboneleri (Çarşı)", "xlsx", now)).toBe("su-aboneleri-carsi-2026-12-21.xlsx");
    expect(tableFileName("…", "ods", now)).toBe("tablo-2026-12-21.ods");
  });
});
