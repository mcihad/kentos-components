// kit-lint-ignore-file hex-colour: colours inside the files, which Excel and OpenOffice draw; no token reaches them.
import { formatNumber } from "./format";
import { foldText } from "./search";
import { type ZipEntry, zip } from "./zip";

/*
 * A table as a file, made in the browser without a library: an Excel workbook, an OpenOffice
 * spreadsheet, CSV and a text document, all as Turkish programs expect them.
 *
 *   const file = await tableFile("xlsx", { title: "Projeler", columns: ["Ad", "Olay"], rows: [["Kent kart", 48]] });
 *   saveFile(tableFileName("Projeler", "xlsx"), file);
 *
 * Numbers and dates stay numbers and dates in the spreadsheets, so they sort and add up there. A file is plain black on
 * white, so it prints as it looks: the header row is bold over a thin line.
 */

/**
 * The value of a cell. A text that is an ISO day or time, as JSON brings it ("2026-12-21",
 * "2026-12-21T09:30:00Z"), counts as a date, shown in the reader's own time zone.
 */
export type TableFileValue = string | number | bigint | boolean | Date | null | undefined;

/** What a file holds: its title, the headers of its columns, and the values of each row in their order. */
export type TableFileContent = {
  /** What the table lists: the name of the sheet, the heading of the text document. */
  title: string;
  columns: readonly string[];
  rows: readonly (readonly TableFileValue[])[];
};

/** Excel, OpenOffice (LibreOffice), CSV, and a text document; also the ending of the file's name. */
export type TableFileFormat = "xlsx" | "ods" | "csv" | "txt";

/** A date and time as the reader's clock shows them. */
type Stamp = { year: number; month: number; day: number; hour: number; minute: number; second: number };
type Cell = string | number | Stamp | null;
type DateStyle = "day" | "minute" | "second";
type Column = {
  header: string;
  cells: Cell[];
  /** How exact the dates of the column are: only days, or the time to the minute or the second. */
  dates: DateStyle;
  /** Only numbers and dates, which spreadsheets align to the right. */
  figures: boolean;
  /** The longest text, in characters. */
  width: number;
};

const isoDate = /^([1-9]\d{3})-(\d{2})-(\d{2})(T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;
/** Spreadsheets keep 15 digits of a number; a longer one stays a text, with all of them. */
const mostDigits = 1e15;

function stampOf(at: Date): Stamp | null {
  if (Number.isNaN(at.getTime())) return null;
  return {
    year: at.getFullYear(),
    month: at.getMonth() + 1,
    day: at.getDate(),
    hour: at.getHours(),
    minute: at.getMinutes(),
    second: at.getSeconds(),
  };
}

/** The day or time that a text of JSON names; null for any other text, also for a day that no calendar has. */
function stampIn(text: string): Stamp | null {
  const parts = isoDate.exec(text);
  if (!parts) return null;
  const [year = 0, month = 0, day = 0] = parts.slice(1, 4).map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // Checked here, because JavaScript reads "2026-02-30" as the 2nd of March.
  if (month < 1 || month > 12 || day < 1 || day > lastDay) return null;
  return parts[4] ? stampOf(new Date(text)) : { year, month, day, hour: 0, minute: 0, second: 0 };
}

function cellOf(value: TableFileValue): Cell {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "boolean") return value ? "Evet" : "Hayır";
  if (typeof value === "bigint" || typeof value === "number") {
    const number = Number(value);
    return Number.isFinite(number) && Math.abs(number) < mostDigits ? number : String(value);
  }
  if (value instanceof Date) return stampOf(value);
  return stampIn(value) ?? value;
}

const isStamp = (cell: Cell): cell is Stamp => typeof cell === "object" && cell !== null;

const two = (n: number) => String(n).padStart(2, "0");
const plainNumber = new Intl.NumberFormat("tr-TR", { useGrouping: false, maximumFractionDigits: 20 });

/** A cell as a reader sees it: "12,5", "21.12.2026 09:30". */
function textOf(cell: Cell, dates: DateStyle): string {
  if (cell === null) return "";
  if (typeof cell === "string") return cell;
  if (typeof cell === "number") return plainNumber.format(cell);
  const day = `${two(cell.day)}.${two(cell.month)}.${cell.year}`;
  if (dates === "day") return day;
  const minute = `${day} ${two(cell.hour)}:${two(cell.minute)}`;
  return dates === "minute" ? minute : `${minute}:${two(cell.second)}`;
}

const lengthOf = (text: string) => [...text].length;

function columnsOf({ columns, rows }: TableFileContent): Column[] {
  return columns.map((header, at) => {
    const cells = rows.map((row) => cellOf(row[at]));
    const stamps = cells.filter(isStamp);
    const dates = stamps.some((s) => s.second)
      ? "second"
      : stamps.some((s) => s.hour || s.minute)
        ? "minute"
        : "day";
    const filled = cells.filter((cell) => cell !== null);
    const longest = (width: number, cell: Cell) => Math.max(width, lengthOf(textOf(cell, dates)));
    return {
      header,
      cells,
      dates,
      figures: filled.length > 0 && filled.every((cell) => typeof cell !== "string"),
      width: cells.reduce(longest, lengthOf(header)),
    };
  });
}

/** The width of a column of a spreadsheet, in characters. */
const columnWidth = (column: Column) => Math.min(60, Math.max(8, column.width + 3));

// biome-ignore lint/suspicious/noControlCharactersInRegex: XML allows none of these characters.
const notInXml = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

const xmlText = (text: string) =>
  text
    .replace(notInXml, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const xmlHead = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

/** The name of a sheet: at most 31 characters, without those that Excel does not take. */
const sheetName = (title: string) =>
  title
    .replace(/[[\]:*?/\\]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[' ]+/, "")
    .slice(0, 31)
    .replace(/[' ]+$/, "") || "Tablo";

/** "A", "B", …, "Z", "AA": the name of a column of a sheet, from 0. */
function letters(at: number): string {
  const rest = Math.floor(at / 26) - 1;
  return (rest < 0 ? "" : letters(rest)) + String.fromCharCode(65 + (at % 26));
}

/* ---------------------------------------------------------------- Excel */

const xlsxMain = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const xlsxRelations = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const xlsxPackage = "http://schemas.openxmlformats.org/package/2006";
const xlsxTypes = "application/vnd.openxmlformats-officedocument.spreadsheetml";
/** The numbers of the styles in styles.xml. */
const xlsxStyle = { header: 1, figuresHeader: 2, day: 3, minute: 4, second: 5 } as const;

/** The most characters that Excel takes in a cell; with one more it calls the file damaged. */
const mostText = 32_767;

function xlsx(title: string, columns: Column[], count: number): ZipEntry[] {
  const strings = new Map<string, number>();
  const share = (text: string) => {
    const cut = text.length > mostText ? `${text.slice(0, mostText - 1)}…` : text;
    const at = strings.get(cut) ?? strings.size;
    strings.set(cut, at);
    return at;
  };
  let texts = 0;
  const textCell = (ref: string, text: string, style = 0) => {
    texts++;
    return `<c r="${ref}"${style ? ` s="${style}"` : ""} t="s"><v>${share(text)}</v></c>`;
  };
  const dataCell = (ref: string, cell: Cell, dates: DateStyle) => {
    if (cell === null) return "";
    if (typeof cell === "string") return textCell(ref, cell);
    if (typeof cell === "number") return `<c r="${ref}"><v>${cell}</v></c>`;
    const { year, month, day, hour, minute, second } = cell;
    // Days since 1899-12-30. Excel knows no day before 1900, and counts one too many in its first two months.
    const serial = Date.UTC(year, month - 1, day, hour, minute, second) / 86_400_000 + 25_569;
    if (year < 1900 || serial < 61) return textCell(ref, textOf(cell, dates));
    return `<c r="${ref}" s="${xlsxStyle[dates]}"><v>${serial}</v></c>`;
  };

  const header = columns
    .map((c, at) =>
      textCell(`${letters(at)}1`, c.header, c.figures ? xlsxStyle.figuresHeader : xlsxStyle.header),
    )
    .join("");
  const rows = Array.from({ length: count }, (_, row) => {
    const cells = columns.map((c, at) => dataCell(`${letters(at)}${row + 2}`, c.cells[row] ?? null, c.dates));
    return `<row r="${row + 2}">${cells.join("")}</row>`;
  });
  const lastColumn = letters(columns.length - 1);
  const all = `A1:${lastColumn}${count + 1}`;
  const name = sheetName(title);
  const quoted = xmlText(`'${name.replace(/'/g, "''")}'`);

  return [
    {
      name: "[Content_Types].xml",
      content: `${xmlHead}<Types xmlns="${xlsxPackage}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${xlsxTypes}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${xlsxTypes}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${xlsxTypes}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${xlsxTypes}.sharedStrings+xml"/></Types>`,
    },
    {
      name: "_rels/.rels",
      content: `${xmlHead}<Relationships xmlns="${xlsxPackage}/relationships"><Relationship Id="rId1" Type="${xlsxRelations}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      // The header row repeats on every printed page.
      content: `${xmlHead}<workbook xmlns="${xlsxMain}" xmlns:r="${xlsxRelations}"><sheets><sheet name="${xmlText(name)}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${quoted}!$A$1:$${lastColumn}$${count + 1}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">${quoted}!$1:$1</definedName></definedNames></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      content: `${xmlHead}<Relationships xmlns="${xlsxPackage}/relationships"><Relationship Id="rId1" Type="${xlsxRelations}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${xlsxRelations}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${xlsxRelations}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    },
    {
      name: "xl/worksheets/sheet1.xml",
      // The header row stays in place and filters; a printed page is as wide as the table.
      content: `${xmlHead}<worksheet xmlns="${xlsxMain}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="${all}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><cols>${columns
        .map((c, at) => `<col min="${at + 1}" max="${at + 1}" width="${columnWidth(c)}" customWidth="1"/>`)
        .join(
          "",
        )}</cols><sheetData><row r="1">${header}</row>${rows.join("")}</sheetData><autoFilter ref="${all}"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`,
    },
    {
      name: "xl/styles.xml",
      content: `${xmlHead}<styleSheet xmlns="${xlsxMain}"><numFmts count="3"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="165" formatCode="dd\\.mm\\.yyyy\\ hh:mm"/><numFmt numFmtId="166" formatCode="dd\\.mm\\.yyyy\\ hh:mm:ss"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>${[
        164, 165, 166,
      ]
        .map(
          (id) => `<xf numFmtId="${id}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`,
        )
        .join(
          "",
        )}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    },
    {
      name: "xl/sharedStrings.xml",
      content: `${xmlHead}<sst xmlns="${xlsxMain}" count="${texts}" uniqueCount="${strings.size}">${[
        ...strings.keys(),
      ]
        // "_x0041_" is how Excel writes a character by its code, so a text that looks like one is written so itself.
        .map((text) => xmlText(text).replace(/_(?=x[0-9a-f]{4}_)/gi, "_x005F_"))
        .map((text) => `<si><t xml:space="preserve">${text}</t></si>`)
        .join("")}</sst>`,
    },
  ];
}

/* ----------------------------------------------------------- OpenOffice */

const odf = "urn:oasis:names:tc:opendocument:xmlns";
const odsType = "application/vnd.oasis.opendocument.spreadsheet";

/** The paragraphs of a text: the format keeps neither line breaks nor repeated spaces by itself. */
const odsText = (text: string) =>
  text
    .split(/\r\n|\r|\n/)
    .map((line) => {
      const kept = xmlText(line)
        .replace(/^ | (?= )/g, "<text:s/>")
        .replace(/\t/g, "<text:tab/>");
      return `<text:p>${kept}</text:p>`;
    })
    .join("");

function ods(title: string, columns: Column[], count: number): ZipEntry[] {
  const name = xmlText(sheetName(title));
  const quoted = `&apos;${xmlText(sheetName(title).replace(/'/g, "''"))}&apos;`;
  const range = `${quoted}.A1:${quoted}.${letters(columns.length - 1)}${count + 1}`;
  const dataCell = (cell: Cell, dates: DateStyle) => {
    if (cell === null) return "<table:table-cell/>";
    const text = odsText(textOf(cell, dates));
    if (typeof cell === "string") {
      return `<table:table-cell office:value-type="string">${text}</table:table-cell>`;
    }
    if (typeof cell === "number") {
      return `<table:table-cell office:value-type="float" office:value="${cell}">${text}</table:table-cell>`;
    }
    const day = `${String(cell.year).padStart(4, "0")}-${two(cell.month)}-${two(cell.day)}`;
    const value = dates === "day" ? day : `${day}T${two(cell.hour)}:${two(cell.minute)}:${two(cell.second)}`;
    return `<table:table-cell table:style-name="${dates}" office:value-type="date" office:date-value="${value}">${text}</table:table-cell>`;
  };
  const dot = "<number:text>.</number:text>";
  const colon = "<number:text>:</number:text>";
  const parts = {
    day: `<number:day number:style="long"/>${dot}<number:month number:style="long"/>${dot}<number:year number:style="long"/>`,
    minute: `<number:text> </number:text><number:hours number:style="long"/>${colon}<number:minutes number:style="long"/>`,
    second: `${colon}<number:seconds number:style="long"/>`,
  };
  const dateStyle = (style: DateStyle, format: string) =>
    `<number:date-style style:name="${style}-format">${format}</number:date-style><style:style style:name="${style}" style:family="table-cell" style:data-style-name="${style}-format"/>`;
  const headerStyle = (style: string, more = "") =>
    `<style:style style:name="${style}" style:family="table-cell"><style:table-cell-properties fo:border-bottom="0.5pt solid #000000"/>${more}<style:text-properties fo:font-weight="bold" style:font-weight-asian="bold" style:font-weight-complex="bold"/></style:style>`;
  const config = (key: string, type: string, value: string | number) =>
    `<config:config-item config:name="${key}" config:type="${type}">${value}</config:config-item>`;

  const styles = [
    ...columns.map(
      (c, at) =>
        `<style:style style:name="column${at + 1}" style:family="table-column"><style:table-column-properties style:column-width="${(columnWidth(c) * 0.2).toFixed(2)}cm"/></style:style>`,
    ),
    `<style:style style:name="sheet" style:family="table" style:master-page-name="Default"><style:table-properties table:display="true"/></style:style>`,
    headerStyle("header"),
    headerStyle("figures-header", '<style:paragraph-properties fo:text-align="end"/>'),
    dateStyle("day", parts.day),
    dateStyle("minute", parts.day + parts.minute),
    dateStyle("second", parts.day + parts.minute + parts.second),
  ].join("");
  const header = columns
    .map(
      (c) =>
        `<table:table-cell table:style-name="${c.figures ? "figures-header" : "header"}" office:value-type="string">${odsText(c.header)}</table:table-cell>`,
    )
    .join("");
  const rows = Array.from({ length: count }, (_, row) => {
    const cells = columns.map((c) => dataCell(c.cells[row] ?? null, c.dates));
    return `<table:table-row>${cells.join("")}</table:table-row>`;
  });

  return [
    { name: "mimetype", content: odsType, stored: true },
    {
      name: "META-INF/manifest.xml",
      content: `${xmlHead}<manifest:manifest xmlns:manifest="${odf}:manifest:1.0" manifest:version="1.3"><manifest:file-entry manifest:full-path="/" manifest:version="1.3" manifest:media-type="${odsType}"/>${[
        "content",
        "styles",
        "settings",
      ]
        .map(
          (file) => `<manifest:file-entry manifest:full-path="${file}.xml" manifest:media-type="text/xml"/>`,
        )
        .join("")}</manifest:manifest>`,
    },
    {
      name: "content.xml",
      content: `${xmlHead}<office:document-content xmlns:office="${odf}:office:1.0" xmlns:style="${odf}:style:1.0" xmlns:text="${odf}:text:1.0" xmlns:table="${odf}:table:1.0" xmlns:number="${odf}:datastyle:1.0" xmlns:fo="${odf}:xsl-fo-compatible:1.0" office:version="1.3"><office:automatic-styles>${styles}</office:automatic-styles><office:body><office:spreadsheet><table:table table:name="${name}" table:style-name="sheet">${columns
        .map((_, at) => `<table:table-column table:style-name="column${at + 1}"/>`)
        .join(
          "",
        )}<table:table-header-rows><table:table-row>${header}</table:table-row></table:table-header-rows>${rows.join("")}</table:table><table:database-ranges><table:database-range table:name="Kayıtlar" table:target-range-address="${range}" table:display-filter-buttons="true"/></table:database-ranges></office:spreadsheet></office:body></office:document-content>`,
    },
    {
      name: "styles.xml",
      // A printed page lies on its side and is as wide as the table.
      content: `${xmlHead}<office:document-styles xmlns:office="${odf}:office:1.0" xmlns:style="${odf}:style:1.0" xmlns:fo="${odf}:xsl-fo-compatible:1.0" office:version="1.3"><office:automatic-styles><style:page-layout style:name="page"><style:page-layout-properties fo:page-width="29.7cm" fo:page-height="21cm" style:print-orientation="landscape" style:scale-to-X="1" style:scale-to-Y="0"/></style:page-layout></office:automatic-styles><office:master-styles><style:master-page style:name="Default" style:page-layout-name="page"/></office:master-styles></office:document-styles>`,
    },
    {
      name: "settings.xml",
      // The header row stays in place.
      content: `${xmlHead}<office:document-settings xmlns:office="${odf}:office:1.0" xmlns:config="${odf}:config:1.0" xmlns:ooo="http://openoffice.org/2004/office" office:version="1.3"><office:settings><config:config-item-set config:name="ooo:view-settings"><config:config-item-map-indexed config:name="Views"><config:config-item-map-entry>${config("ViewId", "string", "view1")}<config:config-item-map-named config:name="Tables"><config:config-item-map-entry config:name="${name}">${config("VerticalSplitMode", "short", 2)}${config("VerticalSplitPosition", "int", 1)}${config("ActiveSplitRange", "short", 2)}${config("PositionTop", "int", 0)}${config("PositionBottom", "int", 1)}</config:config-item-map-entry></config:config-item-map-named>${config("ActiveTable", "string", name)}</config:config-item-map-entry></config:config-item-map-indexed></config:config-item-set></office:settings></office:document-settings>`,
    },
  ];
}

/* ------------------------------------------------------------------ CSV */

/** A number or a phone number that begins with a sign; anything else after a sign may be a formula. */
const signed = /^[+-][\d\s().,/-]*$/;

/** A field of CSV. A spreadsheet that opens the file must not run a text as a formula. */
function csvField(text: string): string {
  const formula = /^[=@\t\r]/.test(text) || (/^[+-]/.test(text) && !signed.test(text));
  const safe = formula ? `'${text}` : text;
  return /[;"\r\n]|^\s|\s$/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function csv(columns: Column[], count: number): string {
  const lines = [columns.map((c) => csvField(c.header))];
  for (let row = 0; row < count; row++) {
    lines.push(
      columns.map((c) => {
        const cell = c.cells[row] ?? null;
        const text = textOf(cell, c.dates);
        return typeof cell === "number" ? text : csvField(text);
      }),
    );
  }
  return lines.map((line) => `${line.join(";")}\r\n`).join("");
}

/* -------------------------------------------------------- Text document */

/** The widest column of a text document; a longer value goes on in the next line of its column. */
const widest = 60;

/** Breaks a text into lines of at most `width` characters, between words where it can. */
function linesOf(text: string, width: number): string[] {
  return text.split(/\r\n|\r|\n/).flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.replace(/\t/g, " ").split(" ")) {
      if (line && lengthOf(line) + 1 + lengthOf(word) > width) {
        lines.push(line);
        line = "";
      }
      const letters = [...(line ? `${line} ${word}` : word)];
      while (letters.length > width) lines.push(letters.splice(0, width).join(""));
      line = letters.join("");
    }
    return [...lines, line];
  });
}

function txt(title: string, columns: Column[], count: number, now: Date): string {
  const widths = columns.map((c) => Math.min(widest, c.width));
  const row = (texts: string[]): string[] => {
    const cells = texts.map((text, at) => linesOf(text, widths[at] ?? widest));
    const height = Math.max(1, ...cells.map((lines) => lines.length));
    return Array.from({ length: height }, (_, line) =>
      cells
        .map((lines, at) => {
          const part = lines[line] ?? "";
          const room = " ".repeat(Math.max(0, (widths[at] ?? 0) - lengthOf(part)));
          return columns[at]?.figures ? room + part : part + room;
        })
        .join("  ")
        .trimEnd(),
    );
  };
  const rows = Array.from({ length: count }, (_, at) =>
    row(columns.map((c) => textOf(c.cells[at] ?? null, c.dates))),
  );
  // Rows of several lines stand apart.
  const apart = rows.some((lines) => lines.length > 1);
  const at = stampOf(now);
  return [
    title,
    `${at ? `${textOf(at, "minute")}, ` : ""}${plainNumber.format(count)} kayıt`,
    "",
    ...row(columns.map((c) => c.header)),
    widths.map((width) => "-".repeat(width)).join("  "),
    ...rows.flatMap((lines) => (apart ? [...lines, ""] : lines)),
  ]
    .map((line) => `${line}\r\n`)
    .join("");
}

/* ---------------------------------------------------------------- Files */

// Windows programs read a text without this mark as an old Turkish code page.
const byteOrderMark = "\uFEFF";

/** Where a sheet of Excel and LibreOffice ends, its header row included; they call a longer one damaged. */
const sheetRows = 1_048_576;

/** Makes a file of a table. Fails with a Turkish message when a spreadsheet cannot hold all of its rows. */
export async function tableFile(
  format: TableFileFormat,
  content: TableFileContent,
  now = new Date(),
): Promise<Blob> {
  const count = content.rows.length;
  if ((format === "xlsx" || format === "ods") && count >= sheetRows) {
    throw new Error(`Bir çalışma sayfasına en çok ${formatNumber(sheetRows - 1)} kayıt sığar.`);
  }
  const columns = columnsOf(content);
  switch (format) {
    case "xlsx":
      return new Blob([await zip(xlsx(content.title, columns, count), now)], { type: `${xlsxTypes}.sheet` });
    case "ods":
      return new Blob([await zip(ods(content.title, columns, count), now)], { type: odsType });
    case "csv":
      return new Blob([byteOrderMark, csv(columns, count)], { type: "text/csv;charset=utf-8" });
    case "txt":
      return new Blob([byteOrderMark, txt(content.title, columns, count, now)], {
        type: "text/plain;charset=utf-8",
      });
  }
}

/** The name of a file of a table, with the day: "Su aboneleri" → "su-aboneleri-2026-12-21.xlsx". */
export function tableFileName(title: string, format: TableFileFormat, now = new Date()): string {
  const slug = foldText(title)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "tablo"}-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.${format}`;
}
