/*
 * Formatted text as a printed page knows it: paragraphs, headings, lists, tables, and letters that are bold or have a
 * colour. What a browser makes while somebody writes, and what a paste brings along, is read into that and written anew;
 * nothing else gets through, no matter what it is. It needs no browser.
 */

/** What stands on lines of its own. */
export type RichTextBlock = "p" | "h1" | "h2" | "h3" | "h4" | "blockquote";

type Node = { tag: string; attrs: Record<string, string>; children: (Node | string)[] };

/** The tags that are read, and what each is written as. An empty name keeps what is in it and drops the tag. */
const TAGS: Readonly<Record<string, string>> = {
  p: "p",
  div: "p",
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  h5: "h4",
  h6: "h4",
  blockquote: "blockquote",
  ul: "ul",
  ol: "ol",
  li: "li",
  table: "table",
  thead: "thead",
  tbody: "tbody",
  tfoot: "tbody",
  tr: "tr",
  th: "th",
  td: "td",
  hr: "hr",
  br: "br",
  b: "b",
  strong: "b",
  i: "i",
  em: "i",
  u: "u",
  ins: "u",
  s: "s",
  strike: "s",
  del: "s",
  mark: "mark",
  a: "a",
  span: "span",
  font: "span",
};
const VOID = new Set(["br", "hr"]);
const BLOCKS = new Set(["p", "h1", "h2", "h3", "h4", "blockquote", "ul", "ol", "table", "hr"]);
const PARTS = new Set(["li", "thead", "tbody", "tr", "th", "td"]);
/** What is in them is code, and not text. */
const DROPPED = /^(script|style|head|title|template|noscript|iframe|object|svg|math|xml)$/;
const FONT_SIZES = ["", "8pt", "10pt", "12pt", "14pt", "18pt", "24pt", "36pt"];

const PIECES =
  /<!--[\s\S]*?(?:-->|$)|<!\[[\s\S]*?\]>|<[!?][^>]*>|<(\/?)([a-zA-Z][\w:-]*)((?:[^"'<>]|"[^"]*"|'[^']*')*)>|[^<]+|</g;
const ATTRIBUTE = /([a-zA-Z][\w-]*)\s*(?:=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g;
const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
};

const decoded = (text: string): string =>
  text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (!name.startsWith("#")) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = /^#x/i.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
const escaped = (text: string): string =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\u00a0", "&nbsp;");
const quoted = (text: string): string => escaped(text).replaceAll('"', "&quot;");

/** `rgb(180, 35, 42)` as a browser writes a colour, or one that is written as numbers already; null for anything else. */
function colourOf(value: string | undefined): string | null {
  const text = value?.trim() ?? "";
  if (/^#([\da-f]{3}|[\da-f]{6})$/i.test(text)) return text.toUpperCase();
  const parts = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+)\s*)?\)$/i.exec(text);
  if (parts === null)
    return /^[a-z]{3,20}$/i.test(text) && text !== "inherit" && text !== "transparent" ? text : null;
  if (parts[4] !== undefined && Number(parts[4]) === 0) return null;
  return `#${[parts[1], parts[2], parts[3]].map((part) => Math.min(255, Number(part)).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

const declarations = (style: string | undefined): Record<string, string> =>
  Object.fromEntries(
    (style ?? "").split(";").flatMap((one) => {
      const at = one.indexOf(":");
      return at < 0 ? [] : [[one.slice(0, at).trim().toLowerCase(), one.slice(at + 1).trim()] as const];
    }),
  );

/** `13.333px` in points, to the half of one. */
function sizeOf(value: string | undefined): string | null {
  const size = /^([\d.]+)(pt|px)$/i.exec(value?.trim() ?? "");
  if (size === null) return null;
  const points = Math.round(Number(size[1]) * (size[2]?.toLowerCase() === "px" ? 0.75 : 1) * 2) / 2;
  return points >= 4 && points <= 200 ? `${points}pt` : null;
}

/** The formatted text as a tree of what is kept. */
function parse(html: string): Node {
  const root: Node = { tag: "", attrs: {}, children: [] };
  const open: Node[] = [root];
  let dropped: string | null = null;
  for (const piece of html.matchAll(PIECES)) {
    const [text, closing, name] = piece;
    const tag = name?.toLowerCase();
    if (dropped !== null) {
      if (closing === "/" && tag === dropped) dropped = null;
      continue;
    }
    if (tag === undefined) {
      if (!text.startsWith("<!") && !text.startsWith("<?")) open.at(-1)?.children.push(decoded(text));
      continue;
    }
    if (DROPPED.test(tag)) {
      if (closing !== "/" && !text.endsWith("/>")) dropped = tag;
      continue;
    }
    const known = TAGS[tag];
    if (closing === "/") {
      const at = open.findLastIndex((node) => node.attrs["\0"] === tag);
      if (at > 0) open.length = at;
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const [, key, value] of (piece[3] ?? "").matchAll(ATTRIBUTE)) {
      if (key !== undefined)
        attrs[key.toLowerCase()] = decoded((value ?? "").replace(/^(["'])([\s\S]*)\1$/, "$2"));
    }
    const node: Node = { tag: known ?? "", attrs: { ...attrs, "\0": tag }, children: [] };
    if (known !== undefined) endBefore(open, known);
    open.at(-1)?.children.push(node);
    if (known === undefined || !VOID.has(known)) open.push(node);
  }
  return root;
}

/** What a part stands in: a cell in its row, a point in its list. */
const HOLDERS: Readonly<Record<string, readonly string[]>> = {
  td: ["tr"],
  th: ["tr"],
  tr: ["thead", "tbody", "table"],
  thead: ["table"],
  tbody: ["table"],
  li: ["ul", "ol"],
};

/** A paragraph ends where the next one begins, and a cell where its neighbour does, whether or not anybody closed it. */
function endBefore(open: Node[], tag: string): void {
  const holders = HOLDERS[tag];
  if (holders !== undefined) {
    const at = open.findLastIndex((node) => holders.includes(node.tag));
    // What stands in another table meanwhile is not between them.
    if (at > 0 && !open.slice(at + 1).some((node) => node.tag === "table")) open.length = at + 1;
  } else if (BLOCKS.has(tag)) {
    const at = open.findLastIndex((node) => node.tag === "p" && node.attrs["\0"] === "p");
    if (at > 0 && !open.slice(at + 1).some((node) => PARTS.has(node.tag) || BLOCKS.has(node.tag)))
      open.length = at;
  }
}

const ALIGN = /^(left|center|right|justify)$/;

/** Written out: blocks for themselves, and letters that stand between them in a paragraph of their own. */
function write(nodes: readonly (Node | string)[], inBlock: boolean): string {
  let out = "";
  let line = "";
  const end = () => {
    if (!inBlock && line.replace(/<br>|&nbsp;|\s/g, "") !== "") out += `<p>${line.trim()}</p>`;
    else if (inBlock) out += line;
    line = "";
  };
  for (const node of nodes) {
    if (typeof node === "string") {
      line += escaped(node.replace(/[ \t\r\n]+/g, " "));
      continue;
    }
    if (BLOCKS.has(node.tag) || PARTS.has(node.tag)) {
      // A block inside a paragraph, as a browser sometimes leaves it, ends that paragraph.
      if (!inBlock) end();
      out += inBlock ? line : "";
      line = "";
      out += blockOf(node, inBlock);
      continue;
    }
    // A tag nobody knows is no text; what stands in it is, and may be blocks.
    if (node.tag === "" && !inBlock && holdsBlocks(node)) {
      end();
      out += write(node.children, false);
      continue;
    }
    line += inlineOf(node);
  }
  end();
  return out;
}

const holdsBlocks = (node: Node): boolean =>
  node.children.some((child) => typeof child !== "string" && (BLOCKS.has(child.tag) || holdsBlocks(child)));

function blockOf(node: Node, inBlock: boolean): string {
  const { tag, attrs, children } = node;
  if (tag === "hr") return "<hr>";
  // A paragraph around blocks is only a box, as a page that is pasted has many.
  if (tag === "p" && holdsBlocks(node)) return write(children, inBlock);
  const style = declarations(attrs.style);
  const align = [style["text-align"], attrs.align].find((one) => one !== undefined && ALIGN.test(one));
  const inside = write(children, tag !== "blockquote" || !holdsBlocks(node));
  if (tag === "p" && inBlock) return inside === "" ? "" : `${inside}<br>`;
  if (tag === "p" && inside === "") return "";
  const spans = ["colspan", "rowspan"]
    .flatMap((name) =>
      /^[2-9]\d?$/.test(attrs[name] ?? "") && (tag === "td" || tag === "th")
        ? [` ${name}="${attrs[name]}"`]
        : [],
    )
    .join("");
  const said = align === undefined || align === "left" ? "" : ` style="text-align:${align}"`;
  return `<${tag}${spans}${said}>${/^(li|td|th)$/.test(tag) ? inside.replace(/<br>$/, "") : inside}</${tag}>`;
}

function inlineOf(node: Node): string {
  const { tag, attrs, children } = node;
  if (attrs["data-token"] !== undefined) return `<span data-token="${quoted(attrs["data-token"])}"></span>`;
  if (tag === "br") return "<br>";
  let inside = write(children, true);
  if (inside === "") return "";
  if (tag === "") return inside;
  const style = declarations(attrs.style);
  const colour = colourOf(style.color ?? (tag === "span" ? attrs.color : undefined));
  const ground = colourOf(style["background-color"] ?? style.background);
  const size =
    sizeOf(style["font-size"]) ?? (tag === "span" ? sizeOf(FONT_SIZES[Number(attrs.size ?? 0)] ?? "") : null);
  const family = (style["font-family"] ?? (tag === "span" ? attrs.face : undefined))
    ?.split(",")[0]
    ?.replace(/["']/g, "")
    .trim();
  const said = [
    colour === null ? "" : `color:${colour}`,
    ground === null ? "" : `background-color:${ground}`,
    size === null ? "" : `font-size:${size}`,
    family === undefined || !/^[\p{L}\d][\p{L}\d .-]{0,60}$/u.test(family) || family === "inherit"
      ? ""
      : `font-family:${family}`,
  ].filter((one) => one !== "");
  if (tag === "a") {
    const address = attrs.href?.trim() ?? "";
    inside = /^(https?:|mailto:|tel:|#)/i.test(address)
      ? `<a href="${quoted(address)}">${inside}</a>`
      : inside;
  } else if (tag !== "span") {
    inside = `<${tag}>${inside}</${tag}>`;
  }
  // Letters that a browser made bold with a style say it as every other one does.
  if (tag === "span") {
    if (/^(bold|bolder|[6-9]00)$/.test(style["font-weight"] ?? "")) inside = `<b>${inside}</b>`;
    if (style["font-style"] === "italic") inside = `<i>${inside}</i>`;
    if (/underline/.test(style["text-decoration"] ?? style["text-decoration-line"] ?? ""))
      inside = `<u>${inside}</u>`;
    if (/line-through/.test(style["text-decoration"] ?? style["text-decoration-line"] ?? ""))
      inside = `<s>${inside}</s>`;
  }
  return said.length === 0 ? inside : `<span style="${said.join(";")}">${inside}</span>`;
}

/**
 * A formatted text with nothing in it but what a printed page knows: whatever a browser, a paste, or a file says is read
 * and written anew. The same text comes back unchanged.
 */
export function cleanRichText(html: string): string {
  return write(parse(html).children, false);
}

/** The letters alone, a line for each block; a place is what `token` says it is. */
export function richTextLetters(html: string, token: (id: string) => string = () => ""): string {
  return decoded(
    cleanRichText(html)
      .replace(/<span data-token="([^"]*)"><\/span>/g, (_, id: string) => escaped(token(decoded(id))))
      .replace(/<(br|\/p|\/h\d|\/li|\/tr|\/blockquote)>/g, "\n")
      .replace(/<\/t[dh]>/g, "\t")
      .replace(/<[^>]*>/g, ""),
  )
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

/** A piece of a formatted text: markup, or a place that is filled in later. */
export type RichTextPart = { html: string } | { id: string };

/** The text as its pieces, in their order: whoever puts values into it writes a formula of them. */
export function richTextParts(html: string): RichTextPart[] {
  return html.split(/(<span data-token="[^"]*"><\/span>)/).flatMap((piece): RichTextPart[] => {
    const id = /^<span data-token="([^"]*)"><\/span>$/.exec(piece)?.[1];
    return id !== undefined ? [{ id: decoded(id) }] : piece === "" ? [] : [{ html: piece }];
  });
}

/** The text of its pieces. */
export const richTextOf = (parts: readonly RichTextPart[]): string =>
  parts.map((part) => ("id" in part ? `<span data-token="${quoted(part.id)}"></span>` : part.html)).join("");
