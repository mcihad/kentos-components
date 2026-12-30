/*
 * A picture of the page as somebody sees it right now, for a message about it
 * such as "this button does nothing". The browser asks nothing, and nobody has
 * to share a screen: the page is copied with its styles, its fonts, and what
 * its fields, drawings and scrolled boxes hold, and the browser draws the copy.
 *
 *   const picture = await takePagePicture({ without: "[data-slot=tooltip-content]" });
 *
 * What comes from another address and does not say that it may be read stays
 * empty: a page in an `iframe`, a picture without CORS. Browser only.
 */

export type PagePictureOptions = {
  /** What does not belong in the picture, as a selector: the tooltip of the button that takes it. */
  without?: string;
  /** Changes a text before it is drawn, such as the number of a person that nobody else should see. */
  text?: (text: string) => string;
  /** Pixels of the picture for one of the page; those of the screen by default. */
  scale?: number;
};

/** Takes the picture. Rejects where the browser cannot draw the page. */
export async function takePagePicture({
  without,
  text,
  scale = window.devicePixelRatio || 1,
}: PagePictureOptions = {}): Promise<File> {
  // The copy first and at once: the page may change while its styles are read.
  const width = window.innerWidth;
  const height = window.innerHeight;
  const paper = getComputedStyle(document.body).backgroundColor;
  const letters = getComputedStyle(document.documentElement).fontSize;
  const copy = copyPage({ without, text });
  const style = document.createElement("style");
  style.textContent = await pageStyles();
  copy.querySelector("head")?.append(style);

  const page = new XMLSerializer()
    .serializeToString(copy)
    // Characters that XML does not know end the whole picture.
    // biome-ignore lint/suspicious/noControlCharactersInRegex: exactly those are looked for.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
  const box = `width="${width}" height="${height}"`;
  const image = new Image();
  // At an address of its own (`blob:`) the picture could not be read again afterwards.
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" ${box} style="font-size:${letters}"><foreignObject ${box}>${page}</foreignObject></svg>`,
  )}`;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.fillStyle = paper;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const file = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!file) throw new Error("encode");
  return new File([file], "sayfa.png", { type: file.type });
}

/** Everything that says how the page looks, as one text that needs no other file. */
async function pageStyles(): Promise<string> {
  const sheets = await Promise.all(
    [...document.styleSheets, ...document.adoptedStyleSheets].map(async (sheet) => {
      if (sheet.disabled) return "";
      const text = await sheetText(sheet);
      const media = sheet.media.mediaText;
      return media ? `@media ${media}{${text}}` : text;
    }),
  );
  const css = sheets.join("\n");
  const fonts = await Promise.all(
    usedFonts(
      fontFaces(css),
      [...document.fonts].filter(({ status }) => status === "loaded"),
    ).map(async (face) => {
      const address = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(face)?.[1];
      return address ? face.replace(address, await dataUrl(address)) : "";
    }),
  );
  return [
    ...fonts,
    pictureCss(css, (query) => matchMedia(query).matches),
    "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}",
  ].join("\n");
}

/** The text of a style sheet, with its addresses written out in full. */
async function sheetText(sheet: CSSStyleSheet): Promise<string> {
  const owner = sheet.ownerNode;
  if (sheet.href) {
    const text = await fetch(sheet.href).then((answer) => (answer.ok ? answer.text() : ""));
    return absoluteUrls(text, sheet.href);
  }
  // As it was written: a browser leaves out of its rules what it did not understand.
  const written = owner instanceof HTMLStyleElement ? owner.textContent : "";
  const text = written?.trim() ? written : [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
  return absoluteUrls(text, document.baseURI);
}

/** Writes the addresses of files in a style sheet out in full. */
export function absoluteUrls(css: string, base: string): string {
  return css.replace(/url\(\s*(["']?)(?!data:|blob:|#)([^"')]+)\1\s*\)/g, (whole, _, address: string) =>
    URL.canParse(address, base) ? `url("${new URL(address, base).href}")` : whole,
  );
}

/** The `@font-face` rules of a style sheet. */
export const fontFaces = (css: string): string[] => css.match(/@font-face\s*\{[^}]*\}/g) ?? [];

/** The letters of a font face as numbers: "U+0-FF, U+4??" is [[0, 255], [1024, 1279]]. */
export function unicodeRanges(text: string): [from: number, to: number][] {
  return text.split(",").map((part) => {
    const [from = "0", to] = part.trim().replace(/^u\+/i, "").split("-");
    return [
      Number.parseInt(from.replaceAll("?", "0"), 16),
      Number.parseInt((to ?? from).replaceAll("?", "f"), 16),
    ];
  });
}

/** Of the font faces of a page those that it has loaded, because it shows letters of them. */
export function usedFonts(
  faces: readonly string[],
  loaded: Iterable<{ family: string; unicodeRange: string; style: string; weight: string }>,
): string[] {
  const nameOf = (family: string) =>
    family
      .trim()
      .replace(/^["']|["']$/g, "")
      .toLowerCase();
  const keyOf = (family: string, style: string, range: string) =>
    [nameOf(family), style.trim().split(" ")[0], ...unicodeRanges(range)].join("|");
  const keys = new Set([...loaded].map((font) => keyOf(font.family, font.style, font.unicodeRange)));
  const read = (face: string, name: string) =>
    new RegExp(`(?<![\\w-])${name}\\s*:\\s*([^;}]+)`).exec(face)?.[1];
  return faces.filter((face) =>
    keys.has(
      keyOf(
        read(face, "font-family") ?? "",
        read(face, "font-style") ?? "normal",
        read(face, "unicode-range") ?? "U+0-10FFFF",
      ),
    ),
  );
}

/**
 * The styles of a page as they fit its picture. There the page is no root of a document, and the browser does not ask
 * what the screen can do, so both are written in: `matches` says whether a question such as "(pointer: coarse)" is true.
 */
export function pictureCss(css: string, matches: (query: string) => boolean): string {
  return (
    css
      .replace(/@font-face\s*\{[^}]*\}/g, "")
      // As strong as the root itself, which another rule may have to overrule.
      .replaceAll(":root", ":is(html,._root)")
      .replace(
        /\(\s*(?:any-)?(?:pointer|hover)\s*:\s*\w+\s*\)|\(\s*prefers-[\w-]+\s*:\s*[\w-]+\s*\)/g,
        (question) => (matches(question) ? "(min-width: 0px)" : "(max-width: 0px)"),
      )
  );
}

async function dataUrl(address: string): Promise<string> {
  const file = await fetch(address).then((answer) => answer.blob());
  return new Promise((done, failed) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => failed(reader.error);
    reader.readAsDataURL(file);
  });
}

/** A copy of the document that looks the same without anything around it. */
function copyPage({ without, text }: Pick<PagePictureOptions, "without" | "text">): HTMLElement {
  const root = document.documentElement;
  const copy = root.cloneNode(true) as HTMLElement;
  const [from, to] = [root, copy].map((node) => document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT)) as [
    TreeWalker,
    TreeWalker,
  ];
  const pairs: [Element, Element][] = [];
  for (let a: Node | null = root, b: Node | null = copy; a && b; a = from.nextNode(), b = to.nextNode())
    pairs.push([a as Element, b as Element]);
  // Read before anything of the copy is replaced, while both still have the same children.
  const gone: Element[] = [];
  for (const [element, twin] of pairs) {
    if (without && element.matches(without)) gone.push(twin);
    if (element.scrollTop || element.scrollLeft) keepScrolled(element, twin);
    hideBars(element, twin);
  }
  for (const [element, twin] of pairs) keepContent(element, twin, text);
  for (const element of gone) element.remove();
  for (const element of copy.querySelectorAll("script,style,link,meta,title,noscript,template,iframe,object"))
    element.remove();
  if (text) {
    const texts = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const [now, next] = [node.nodeValue ?? "", text(node.nodeValue ?? "")];
      if (now !== next) node.nodeValue = next;
    }
  }
  // Without the scroll bar of the page, which would take its room twice.
  copy.style.width = `${root.clientWidth}px`;
  copy.style.height = `${window.innerHeight}px`;
  copy.style.overflow = "hidden";
  return copy;
}

const isElement = (node: unknown): node is HTMLElement | SVGElement =>
  node instanceof HTMLElement || node instanceof SVGElement;

/**
 * Shows a scrolled box as it stands: a copy always begins at its top. Its first child is pulled up by what was scrolled,
 * and the others follow, so what sticks to an edge still does.
 */
function keepScrolled(box: Element, copy: Element) {
  const isPage = box === document.documentElement;
  const [top, left] = isPage ? [window.scrollY, window.scrollX] : [box.scrollTop, box.scrollLeft];
  const children = [...box.children].map((child, i) => ({
    look: getComputedStyle(child),
    twin: copy.children[i],
  }));
  const { display } = getComputedStyle(box);
  const pulls = !display.includes("grid");
  let isFirst = true;
  for (const { look, twin } of children) {
    if (!isElement(twin) || look.position === "fixed" || look.display === "none") continue;
    const isLoose = look.position === "absolute";
    if (isLoose || !pulls) {
      if (look.position !== "sticky") twin.style.translate = `${-left}px ${-top}px`;
    } else if (isFirst) {
      isFirst = false;
      twin.style.marginTop = `${(Number.parseFloat(look.marginTop) || 0) - top}px`;
      twin.style.marginLeft = `${(Number.parseFloat(look.marginLeft) || 0) - left}px`;
    }
  }
}

/** Scroll bars that lie over their box, as on a phone, are not there while nobody scrolls: a picture would draw them. */
function hideBars(box: Element, copy: Element) {
  if (!(box instanceof HTMLElement && copy instanceof HTMLElement)) return;
  if (box.scrollHeight <= box.clientHeight && box.scrollWidth <= box.clientWidth) return;
  const look = getComputedStyle(box);
  if (!/auto|scroll/.test(look.overflow)) return;
  const edges = (...sides: string[]) => sides.reduce((sum, side) => sum + (Number.parseFloat(side) || 0), 0);
  const wide = box.offsetWidth - box.clientWidth - edges(look.borderLeftWidth, look.borderRightWidth);
  const high = box.offsetHeight - box.clientHeight - edges(look.borderTopWidth, look.borderBottomWidth);
  if (wide < 1 && high < 1) copy.style.scrollbarWidth = "none";
}

/** What an element shows and its attributes do not say: what somebody typed, a drawing, a picture. */
function keepContent(element: Element, twin: Element, text: ((text: string) => string) | undefined) {
  if (element instanceof HTMLCanvasElement) {
    const image = document.createElement("img");
    for (const { name, value } of element.attributes)
      if (name !== "width" && name !== "height") image.setAttribute(name, value);
    const { width, height } = getComputedStyle(element);
    Object.assign(image.style, { width, height, maxWidth: "none" });
    image.src = readable(() => element.toDataURL());
    twin.replaceWith(image);
  } else if (element instanceof HTMLImageElement) {
    twin.removeAttribute("srcset");
    twin.removeAttribute("loading");
    if (!element.currentSrc.startsWith("data:"))
      twin.setAttribute(
        "src",
        readable(() => drawn(element, element.naturalWidth, element.naturalHeight)),
      );
  } else if (element instanceof SVGImageElement) {
    const { width, height, href } = element;
    if (!href.baseVal.startsWith("data:"))
      twin.setAttribute(
        "href",
        readable(() => drawn(element, width.baseVal.value, height.baseVal.value)),
      );
  } else if (element instanceof HTMLInputElement) {
    if (element.type === "checkbox" || element.type === "radio")
      twin.toggleAttribute("checked", element.checked);
    else if (element.type !== "file") twin.setAttribute("value", text ? text(element.value) : element.value);
  } else if (element instanceof HTMLTextAreaElement) {
    twin.textContent = element.value;
  } else if (element instanceof HTMLSelectElement && twin instanceof HTMLSelectElement) {
    for (const [i, option] of [...twin.options].entries())
      option.toggleAttribute("selected", i === element.selectedIndex);
  }
}

function drawn(image: HTMLImageElement | SVGImageElement, width: number, height: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL();
}

/** A picture without anything on it. */
const empty = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

/** What a drawing holds, or an empty picture when a part of it comes from somewhere that does not let it be read. */
function readable(read: () => string): string {
  try {
    const url = read();
    // A drawing without a size.
    return url.length > "data:,".length ? url : empty;
  } catch {
    return empty;
  }
}
