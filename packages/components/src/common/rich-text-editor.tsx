import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  HighlighterIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  MinusIcon,
  PaletteIcon,
  RemoveFormattingIcon,
  StrikethroughIcon,
  TableIcon,
  UnderlineIcon,
} from "lucide-react";
import {
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ColorSwatch } from "../lib/color";
import { cleanRichText, type RichTextBlock } from "../lib/rich-text";
import { cn } from "../lib/utils";
import { type KitSay, useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import type { MenuEntry } from "./action-menu";
import { ColorPalette } from "./color-picker";
import { GridSizePicker } from "./grid-size-picker";
import type { TemplateToken } from "./template-field";
import {
  Toolbar,
  ToolbarButton,
  ToolbarMenu,
  ToolbarPanel,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "./toolbar";

/*
 * Formatted text as one writes a letter: headings, lists, tables, colours,
 * and named places that are filled in later. What is written is the small
 * HTML of lib/rich-text and nothing else, whatever a paste brings along.
 *
 *   <RichTextEditor label="Metin" value={html} onValueChange={setHtml}
 *     token={(id) => ({ label: names[id] })} ref={editor} />
 *   <Button onClick={() => editor.current?.insert("ad")}>Ad</Button>
 */

/** What an application may ask of the editor. */
export type RichTextEditorHandle = {
  focus: () => void;
  /** Puts a named place where the caret is, or was last. */
  insert: (id: string) => void;
};

type Now = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  block: RichTextBlock;
  align: "left" | "center" | "right" | "justify";
  list: "ul" | "ol" | "";
  cell: HTMLTableCellElement | null;
};

const nothing: Now = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  block: "p",
  align: "left",
  list: "",
  cell: null,
};
const blocks: readonly { value: RichTextBlock; label: string }[] = [
  { value: "p", label: "Paragraf" },
  { value: "h1", label: "Başlık 1" },
  { value: "h2", label: "Başlık 2" },
  { value: "h3", label: "Başlık 3" },
  { value: "blockquote", label: "Alıntı" },
];
const sizes = [8, 9, 10, 11, 12, 14, 16, 18, 24, 32];
const tokenClass =
  "mx-px inline-block cursor-pointer select-none whitespace-nowrap rounded-sm bg-(--surface-brand-subtle) px-1 text-(--text-brand) [font-size:0.95em]";
const invalidClass = "bg-(--status-danger-bg) text-(--status-danger-fg)";
/** A menu holds the focus until it has closed, and a browser formats only what has it. */
const afterMenu = (work: () => void) => void setTimeout(work);
/** How long the typing of one step of the history may rest, in milliseconds. */
const STEP = 600;

/** What a browser is told to do with what is chosen. */
type Order = readonly [command: string, argument?: string, withStyle?: boolean];
/** The orders for letters: where none are chosen, they are for those that come next. */
const LETTERS = /^(bold|italic|underline|strikeThrough|foreColor|hiliteColor|fontSize)$/;
const obey = ([command, argument, withStyle = false]: Order) => {
  document.execCommand("defaultParagraphSeparator", false, "p");
  document.execCommand("styleWithCSS", false, String(withStyle));
  document.execCommand(command, false, argument);
};
/** Whether the letters at the caret are so. What is no browser, such as jsdom, knows none of these commands. */
const isOn = (command: string) => document.queryCommandState?.(command) ?? false;

export function RichTextEditor({
  value,
  onValueChange,
  label,
  placeholder,
  token,
  onTokenPress,
  swatches,
  tools,
  paper = false,
  readOnly = false,
  ref,
  className,
}: {
  /** The HTML of lib/rich-text; a place is `<span data-token="…"></span>`. */
  value: string;
  onValueChange: (html: string) => void;
  /** Accessible name. */
  label: string;
  placeholder?: string;
  /** What a place is called. */
  token?: (id: string) => TemplateToken;
  onTokenPress?: (id: string) => void;
  /** The ready colours of letters and of what is behind them. */
  swatches?: readonly ColorSwatch[];
  /** What else belongs into the toolbar, such as the button that puts a place in. */
  tools?: ReactNode;
  /** On white in the dark theme too, for a text that is printed. */
  paper?: boolean;
  readOnly?: boolean;
  ref?: Ref<RichTextEditorHandle>;
  className?: string;
}) {
  const say = useKitWords();
  const box = useRef<HTMLDivElement>(null);
  const caret = useRef<Range | null>(null);
  /** What was chosen at the caret for the letters that come next: a browser forgets it once a panel has the focus. */
  const coming = useRef<{ node: Node; at: number; orders: Order[] } | null>(null);
  /** The size of the letters a browser was told to make as large as it can. */
  const points = useRef(0);
  const past = useRef<{ html: string; at: number }[]>([]);
  const future = useRef<string[]>([]);
  const latest = useRef({ value, token, onValueChange });
  latest.current = { value, token, onValueChange };
  const [now, setNow] = useState<Now>(nothing);

  const draw = useCallback((html: string) => {
    const field = box.current;
    if (!field) return;
    field.replaceChildren(...nodesOf(html, latest.current.token));
  }, []);

  useLayoutEffect(() => {
    const field = box.current;
    if (
      field &&
      (field.dataset.drawn === undefined || cleanRichText(field.innerHTML) !== cleanRichText(value))
    ) {
      field.dataset.drawn = "";
      draw(value);
    }
  }, [value, draw]);

  // The name of a place may be known only later.
  useEffect(() => {
    for (const place of box.current?.querySelectorAll<HTMLElement>("[data-token]") ?? []) dress(place, token);
  }, [token]);

  const look = useCallback(() => {
    const field = box.current;
    const selection = window.getSelection();
    if (!field || !selection?.rangeCount || !field.contains(selection.anchorNode)) return;
    caret.current = selection.getRangeAt(0).cloneRange();
    const { anchorNode, anchorOffset } = selection;
    if (coming.current && (coming.current.node !== anchorNode || coming.current.at !== anchorOffset))
      coming.current = null;
    const at =
      selection.anchorNode instanceof Element
        ? selection.anchorNode
        : (selection.anchorNode?.parentElement ?? null);
    const within = <T extends HTMLElement>(what: string): T | null => {
      const found = at?.closest<T>(what);
      return found && field.contains(found) && !found.contains(field) ? found : null;
    };
    const block = within<HTMLElement>("p,h1,h2,h3,h4,li,td,th,blockquote");
    const align = block === null ? "left" : getComputedStyle(block).textAlign;
    setNow({
      bold: isOn("bold"),
      italic: isOn("italic"),
      underline: isOn("underline"),
      strike: isOn("strikeThrough"),
      block: (within("h1,h2,h3,blockquote")?.tagName.toLowerCase() ?? "p") as RichTextBlock,
      align: /^(center|right|justify)$/.test(align) ? (align as Now["align"]) : "left",
      list: (within("ul,ol")?.tagName.toLowerCase() ?? "") as Now["list"],
      cell: within<HTMLTableCellElement>("td,th"),
    });
  }, []);
  useEffect(() => {
    document.addEventListener("selectionchange", look);
    return () => document.removeEventListener("selectionchange", look);
  }, [look]);

  const tell = (step = true) => {
    const field = box.current;
    if (!field) return;
    // A browser knows seven sizes and calls none of them by its points; the largest stands for the one that was asked for.
    for (const letters of field.querySelectorAll<HTMLElement>('font[size="7"]')) {
      letters.removeAttribute("size");
      letters.style.fontSize = `${points.current}pt`;
    }
    const html = cleanRichText(field.innerHTML);
    const before = latest.current.value;
    if (html === cleanRichText(before)) return;
    if (step) {
      const last = past.current[past.current.length - 1];
      const at = Date.now();
      if (!last || at - last.at > STEP) past.current.push({ html: before, at });
      else last.at = at;
      future.current = [];
    }
    latest.current.onValueChange(html);
  };
  /** What follows is a step of its own. */
  const apart = () => {
    const last = past.current[past.current.length - 1];
    if (last) last.at = 0;
  };
  const back = (forth: boolean) => {
    const next = forth ? future.current.pop() : past.current.pop()?.html;
    if (next === undefined) return;
    if (forth) past.current.push({ html: latest.current.value, at: 0 });
    else future.current.push(latest.current.value);
    draw(next);
    latest.current.onValueChange(cleanRichText(next));
    toEnd(box.current);
  };

  /** Where the work was, also after a panel of the toolbar took the focus. */
  const resume = () => {
    const field = box.current;
    if (!field) return;
    field.focus();
    const selection = window.getSelection();
    if (caret.current && field.contains(caret.current.startContainer)) {
      selection?.removeAllRanges();
      selection?.addRange(caret.current);
      coming.current?.orders.forEach(obey);
    } else toEnd(field);
  };
  const run = (...order: Order) => {
    if (order[0] === "removeFormat") coming.current = null;
    resume();
    apart();
    obey(order);
    const { isCollapsed, anchorNode: node, anchorOffset: at } = window.getSelection() ?? {};
    if (isCollapsed && node && at !== undefined && LETTERS.test(order[0]))
      coming.current = { node, at, orders: [...(coming.current?.orders ?? []), order] };
    tell();
    apart();
    look();
  };
  /** Puts something in: one paragraph goes on in the line of the caret, and anything else stands under it. */
  const put = (html: string) => {
    const field = box.current;
    if (!field) return;
    resume();
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (!range) return;
    let nodes = nodesOf(html, latest.current.token);
    const [only] = nodes;
    const inLine = nodes.length === 1 && only instanceof HTMLParagraphElement;
    if (inLine) nodes = [...only.childNodes];
    change(() => {
      range.deleteContents();
      const at =
        range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement;
      let block = at?.closest("td,th") ?? null;
      if (!block || !field.contains(block)) {
        block = at === field ? null : at;
        while (block && block.parentElement !== field) block = block.parentElement;
      }
      if (inLine) for (const node of [...nodes].reverse()) range.insertNode(node);
      else if (!block) field.append(...nodes);
      else if (block.matches("td,th")) block.append(...nodes);
      else if (block.textContent === "" && !block.querySelector("[data-token],table,hr"))
        block.replaceWith(...nodes);
      else block.after(...nodes);
      const last = nodes.at(-1);
      const cell = nodes
        .find((node): node is HTMLElement => node instanceof HTMLTableElement)
        ?.querySelector("th,td");
      if (cell) range.selectNodeContents(cell);
      else if (last instanceof HTMLElement && !inLine) range.selectNodeContents(last);
      else if (last) range.setStartAfter(last);
      range.collapse(cell !== undefined && cell !== null);
      selection?.removeAllRanges();
      selection?.addRange(range);
    });
  };
  const setSize = (size: number) => {
    points.current = size;
    run("fontSize", "7");
  };
  const change = (work: () => void) => {
    apart();
    work();
    tell();
    apart();
    look();
  };

  useImperativeHandle(ref, () => ({
    focus: () => {
      box.current?.focus();
      toEnd(box.current);
    },
    insert: (id) => {
      resume();
      const place = document.createElement("span");
      place.dataset.token = id;
      dress(place, latest.current.token);
      change(() => {
        // A letter takes the look that was chosen for what comes next, and the place takes the letter's place.
        document.execCommand?.("insertText", false, MARK);
        const selection = window.getSelection();
        const letter = markIn(box.current);
        const range =
          letter === null && selection?.rangeCount ? selection.getRangeAt(0) : document.createRange();
        if (letter === null) {
          if (!selection?.rangeCount) return;
          range.deleteContents();
        } else {
          letter.node.deleteData(letter.at, 1);
          range.setStart(letter.node, letter.at);
          range.collapse(true);
        }
        range.insertNode(place);
        range.setStartAfter(place);
        range.collapse(true);
        selection?.removeAllRanges();
        selection?.addRange(range);
      });
    },
  }));

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (e.nativeEvent.isComposing) return;
    if (mod && !e.altKey && (key === "z" || key === "y")) {
      e.preventDefault();
      e.stopPropagation();
      back(e.shiftKey || key === "y");
    } else if (e.key === "Tab" && now.cell && !mod) {
      // From cell to cell, and out of the table behind the last one.
      const cells = [...(now.cell.closest("table")?.querySelectorAll<HTMLElement>("td,th") ?? [])];
      const next = cells[cells.indexOf(now.cell) + (e.shiftKey ? -1 : 1)];
      if (next) {
        e.preventDefault();
        window.getSelection()?.selectAllChildren(next);
      }
    } else if (e.key === "Tab" && now.list && !mod) {
      e.preventDefault();
      run(e.shiftKey ? "outdent" : "indent");
    } else if (mod && !e.altKey && (key === "b" || key === "i" || key === "u")) {
      e.preventDefault();
      e.stopPropagation();
      run(key === "b" ? "bold" : key === "i" ? "italic" : "underline");
    }
  };

  const table: MenuEntry[] = now.cell === null ? [] : tableEntries(now.cell, change, say);
  return (
    <div
      data-slot="rich-text-editor"
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-md border border-(--input-border) focus-within:border-(--input-border-focus) focus-within:shadow-(--focus-shadow-bordered)",
        className,
      )}
    >
      {readOnly ? null : (
        <Toolbar
          keepFocus
          aria-label={say("{0}: biçim", label)}
          // Its controls stand in as many lines as they need, each as high as one line of a toolbar.
          className="h-auto w-full flex-wrap rounded-none border-0 border-b shadow-none md:h-auto max-md:overflow-x-visible [&>*:not([role=separator])]:h-10 md:[&>*:not([role=separator])]:h-7"
        >
          <ToolbarMenu
            label={say(blocks.find((one) => one.value === now.block)?.label ?? "Paragraf")}
            showLabel
            entries={blocks.map((one) => ({
              label: say(one.label),
              checked: one.value === now.block,
              onSelect: () => afterMenu(() => run("formatBlock", one.value)),
            }))}
          />
          <ToolbarMenu
            label={say("Punto")}
            showLabel
            entries={sizes.map((size) => ({
              label: String(size),
              onSelect: () => afterMenu(() => setSize(size)),
            }))}
          />
          <ToolbarSeparator />
          <ToolbarButton
            icon={BoldIcon}
            label={say("Kalın")}
            pressed={now.bold}
            onClick={() => run("bold")}
          />
          <ToolbarButton
            icon={ItalicIcon}
            label={say("Eğik")}
            pressed={now.italic}
            onClick={() => run("italic")}
          />
          <ToolbarButton
            icon={UnderlineIcon}
            label={say("Altı çizili")}
            pressed={now.underline}
            onClick={() => run("underline")}
          />
          <ToolbarButton
            icon={StrikethroughIcon}
            label={say("Üstü çizili")}
            pressed={now.strike}
            onClick={() => run("strikeThrough")}
          />
          <ToolbarPanel icon={PaletteIcon} label={say("Yazı rengi")}>
            {(close) => (
              <ColorPalette
                value={null}
                swatches={swatches}
                onValueChange={(colour) => {
                  close();
                  afterMenu(() => run("foreColor", colour, true));
                }}
              />
            )}
          </ToolbarPanel>
          <ToolbarPanel icon={HighlighterIcon} label={say("Arkasının rengi")}>
            {(close) => (
              <ColorPalette
                value={null}
                swatches={swatches}
                onValueChange={(colour) => {
                  close();
                  afterMenu(() => run("hiliteColor", colour, true));
                }}
              />
            )}
          </ToolbarPanel>
          <ToolbarSeparator />
          <ToolbarToggleGroup
            type="single"
            aria-label={say("Hizalama")}
            value={now.align}
            onValueChange={(next: string) => next && run(aligning[next as Now["align"]])}
          >
            <ToolbarToggleItem value="left" icon={AlignLeftIcon} label={say("Sola yasla")} />
            <ToolbarToggleItem value="center" icon={AlignCenterIcon} label={say("Ortala")} />
            <ToolbarToggleItem value="right" icon={AlignRightIcon} label={say("Sağa yasla")} />
            <ToolbarToggleItem value="justify" icon={AlignJustifyIcon} label={say("İki yana yasla")} />
          </ToolbarToggleGroup>
          <ToolbarSeparator />
          <ToolbarButton
            icon={ListIcon}
            label={say("Madde imli liste")}
            pressed={now.list === "ul"}
            onClick={() => run("insertUnorderedList")}
          />
          <ToolbarButton
            icon={ListOrderedIcon}
            label={say("Numaralı liste")}
            pressed={now.list === "ol"}
            onClick={() => run("insertOrderedList")}
          />
          {table.length > 0 ? (
            <ToolbarMenu icon={TableIcon} label={say("Tablo")} entries={table} />
          ) : (
            <ToolbarPanel icon={TableIcon} label={say("Tablo ekle")} contentClassName="w-auto p-3">
              {(close) => (
                <GridSizePicker
                  label={say("Tablonun boyu")}
                  onPick={({ rows, columns }) => {
                    close();
                    afterMenu(() => put(tableOf(rows, columns)));
                  }}
                />
              )}
            </ToolbarPanel>
          )}
          <ToolbarPanel icon={LinkIcon} label={say("Bağlantı")} contentClassName="w-72 p-3">
            {(close) => (
              <LinkForm
                onPick={(address) => {
                  close();
                  afterMenu(() => run(address === null ? "unlink" : "createLink", address ?? undefined));
                }}
              />
            )}
          </ToolbarPanel>
          <ToolbarButton
            icon={MinusIcon}
            label={say("Ayırma çizgisi")}
            onClick={() => run("insertHorizontalRule")}
          />
          <ToolbarButton
            icon={RemoveFormattingIcon}
            label={say("Biçimi temizle")}
            onClick={() => run("removeFormat")}
          />
          {tools ? (
            <>
              <ToolbarSeparator />
              {tools}
            </>
          ) : null}
        </Toolbar>
      )}
      {/* biome-ignore lint/a11y/useSemanticElements: no field of HTML holds anything but letters. */}
      <div
        ref={box}
        role="textbox"
        tabIndex={0}
        aria-label={label}
        aria-multiline
        aria-readonly={readOnly || undefined}
        aria-placeholder={placeholder}
        data-empty={cleanRichText(value) === "" || undefined}
        data-placeholder={placeholder}
        contentEditable={!readOnly}
        suppressContentEditableWarning
        spellCheck={false}
        onInput={() => markIn(box.current) === null && tell()}
        onKeyDown={onKeyDown}
        onPaste={(e: ClipboardEvent<HTMLDivElement>) => {
          e.preventDefault();
          const html = cleanRichText(e.clipboardData.getData("text/html"));
          if (html === "") run("insertText", e.clipboardData.getData("text/plain"));
          else put(html);
        }}
        // A place that was dragged would leave its name behind and lose what it stands for.
        onDrop={(e) => e.preventDefault()}
        onClick={(e) => {
          const id = e.target instanceof HTMLElement ? e.target.dataset.token : undefined;
          if (id !== undefined) onTokenPress?.(id);
        }}
        className={cn(
          "wrap-anywhere relative min-h-40 flex-1 cursor-text overflow-y-auto px-4 py-3 text-base leading-normal outline-none md:text-sm",
          "data-[empty]:before:pointer-events-none data-[empty]:before:float-left data-[empty]:before:h-0 data-[empty]:before:text-subtle data-[empty]:before:content-[attr(data-placeholder)]",
          "[&_h1]:font-bold [&_h1]:text-2xl [&_h2]:font-bold [&_h2]:text-xl [&_h3]:font-semibold [&_h3]:text-lg [&_p]:my-1.5 [&_h1]:my-2 [&_h2]:my-2 [&_h3]:my-2",
          "[&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:pl-3",
          "[&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-semibold [&_a]:underline [&_hr]:my-3",
          paper ? "bg-white text-black" : "bg-(--input-bg)",
        )}
      />
    </div>
  );
}

const aligning: Record<Now["align"], string> = {
  left: "justifyLeft",
  center: "justifyCenter",
  right: "justifyRight",
  justify: "justifyFull",
};

function LinkForm({ onPick }: { onPick: (address: string | null) => void }) {
  const say = useKitWords();
  const [address, setAddress] = useState("");
  const pick = () => {
    const said = address.trim();
    if (said !== "")
      onPick(
        /^[a-z][a-z\d+.-]*:/i.test(said) || said.startsWith("#")
          ? said
          : /^[^\s@]+@[^\s@]+$/.test(said)
            ? `mailto:${said}`
            : `https://${said}`,
      );
  };
  return (
    <div className="grid gap-2">
      <Input
        autoFocus
        aria-label={say("Adres")}
        placeholder="www.ornek.bel.tr"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            pick();
          }
        }}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => onPick(null)}>
          {say("Bağlantıyı kaldır")}
        </Button>
        <Button type="button" size="sm" disabled={address.trim() === ""} onClick={pick}>
          {say("Bağla")}
        </Button>
      </div>
    </div>
  );
}

/** A text as the browser holds it. Nothing but the tags of lib/rich-text comes through here. */
function nodesOf(html: string, token: ((id: string) => TemplateToken) | undefined): Node[] {
  const holder = document.createElement("template");
  holder.innerHTML = cleanRichText(html);
  // A browser puts the caret into nothing that is empty.
  for (const empty of holder.content.querySelectorAll(
    "p:empty,li:empty,td:empty,th:empty,h1:empty,h2:empty,h3:empty,h4:empty",
  ))
    empty.append(document.createElement("br"));
  for (const place of holder.content.querySelectorAll<HTMLElement>("[data-token]")) dress(place, token);
  return [...holder.content.childNodes];
}

/** Stands for a place until it is there: no keyboard has it. */
const MARK = "\uFFFC";

function markIn(field: HTMLElement | null): { node: Text; at: number } | null {
  if (field === null) return null;
  const letters = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
  for (
    let node = letters.nextNode() as Text | null;
    node !== null;
    node = letters.nextNode() as Text | null
  ) {
    const at = node.data.indexOf(MARK);
    if (at >= 0) return { node, at };
  }
  return null;
}

/** How a place looks: its name, that nobody writes in it, and whether anybody knows it. */
function dress(place: HTMLElement, token: ((id: string) => TemplateToken) | undefined): void {
  const id = place.dataset.token ?? "";
  const known = token?.(id) ?? { label: id };
  place.contentEditable = "false";
  place.textContent = known.label;
  place.title = known.title ?? "";
  place.className = cn(tokenClass, known.invalid && invalidClass);
}

function toEnd(field: HTMLElement | null): void {
  const selection = window.getSelection();
  if (!field || !selection) return;
  selection.selectAllChildren(field);
  selection.collapseToEnd();
}

const tableOf = (rows: number, columns: number): string => {
  const cells = (tag: string) => `<tr>${`<${tag}></${tag}>`.repeat(columns)}</tr>`;
  return `<table><thead>${cells("th")}</thead><tbody>${cells("td").repeat(Math.max(1, rows - 1))}</tbody></table><p><br></p>`;
};

/** What is done to a table in which the caret stands. */
function tableEntries(
  cell: HTMLTableCellElement,
  change: (work: () => void) => void,
  say: KitSay,
): MenuEntry[] {
  const row = cell.closest("tr");
  const table = cell.closest("table");
  if (!row || !table) return [];
  const column = [...row.cells].indexOf(cell);
  const blank = (tag: string) => {
    const made = document.createElement(tag);
    made.append(document.createElement("br"));
    return made;
  };
  const addRow = (below: boolean) =>
    change(() => {
      const next = document.createElement("tr");
      for (const _ of row.cells) next.append(blank("td"));
      // Under the headings begins the body of the table.
      const body = row.closest("thead") && below ? table.tBodies[0] : null;
      if (body) body.prepend(next);
      else if (below) row.after(next);
      else row.before(next);
    });
  const addColumn = (right: boolean) =>
    change(() => {
      for (const one of table.rows) {
        const beside = one.cells[Math.min(column, one.cells.length - 1)];
        const made = blank(beside?.tagName ?? "td");
        if (right) beside?.after(made);
        else beside?.before(made);
      }
    });
  return [
    { label: say("Üste satır ekle"), onSelect: () => addRow(false) },
    { label: say("Alta satır ekle"), onSelect: () => addRow(true) },
    { label: say("Sola sütun ekle"), onSelect: () => addColumn(false) },
    { label: say("Sağa sütun ekle"), onSelect: () => addColumn(true) },
    { type: "separator" },
    {
      label: say("Satırı sil"),
      onSelect: () => change(() => (table.rows.length > 1 ? row : table).remove()),
    },
    {
      label: say("Sütunu sil"),
      onSelect: () =>
        change(() => {
          if (row.cells.length <= 1) table.remove();
          else for (const one of [...table.rows]) one.cells[column]?.remove();
        }),
    },
    { label: say("Tabloyu sil"), variant: "destructive", onSelect: () => change(() => table.remove()) },
  ];
}
