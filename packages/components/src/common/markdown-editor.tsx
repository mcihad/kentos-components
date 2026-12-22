import {
  BoldIcon,
  CodeIcon,
  Columns2Icon,
  EyeIcon,
  HeadingIcon,
  ImageIcon,
  InfoIcon,
  ItalicIcon,
  LightbulbIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  ListTodoIcon,
  type LucideIcon,
  MessageSquareWarningIcon,
  MinusIcon,
  OctagonAlertIcon,
  PencilIcon,
  QuoteIcon,
  Redo2Icon,
  SquareCodeIcon,
  StrikethroughIcon,
  TableIcon,
  TriangleAlertIcon,
  Undo2Icon,
} from "lucide-react";
import { type ComponentProps, type KeyboardEvent, useDeferredValue, useRef, useState } from "react";
import { formatNumber } from "../lib/format";
import {
  continueList,
  indentList,
  insertCallout,
  insertLink,
  insertSnippet,
  type MarkdownCallout,
  type MarkdownEdit,
  type MarkdownLineStyle,
  type MarkdownMark,
  markdownStats,
  toggleLines,
  toggleMark,
} from "../lib/markdown-edit";
import { ariaShortcut, formatShortcut, matchesShortcut } from "../lib/shortcut";
import { useScrolls } from "../lib/use-scrolls";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Markdown } from "./markdown";
import {
  Toolbar,
  ToolbarButton,
  ToolbarMenu,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "./toolbar";

/*
 * A Markdown editor: a formatting toolbar, shortcuts, lists that continue on
 * Enter, a preview (beside the text when there is room) and a status line.
 * Every command edits the field the way typing does, so undo works.
 *
 *   <MarkdownEditor value={text} onValueChange={setText} onSave={save} />
 */

export type MarkdownEditorView = "write" | "split" | "preview";

type Command = (text: string, start: number, end: number) => MarkdownEdit | null;

const viewLabels: Record<MarkdownEditorView, { label: string; icon: LucideIcon }> = {
  write: { label: "Yaz", icon: PencilIcon },
  split: { label: "Yan yana", icon: Columns2Icon },
  preview: { label: "Önizle", icon: EyeIcon },
};

const mark =
  (kind: MarkdownMark): Command =>
  (text, start, end) =>
    toggleMark(text, start, end, kind);
const style =
  (kind: MarkdownLineStyle): Command =>
  (text, start, end) =>
    toggleLines(text, start, end, kind);

const markShortcuts: [string, Command][] = [
  ["mod+b", mark("bold")],
  ["mod+i", mark("italic")],
  ["mod+e", mark("code")],
  ["mod+k", (text, start, end) => insertLink(text, start, end)],
];

const headings: [string, MarkdownLineStyle][] = [
  ["Başlık 1", "heading1"],
  ["Başlık 2", "heading2"],
  ["Başlık 3", "heading3"],
  ["Düz metin", "paragraph"],
];

const callouts: [string, MarkdownCallout, LucideIcon][] = [
  ["Not", "NOTE", InfoIcon],
  ["İpucu", "TIP", LightbulbIcon],
  ["Önemli", "IMPORTANT", MessageSquareWarningIcon],
  ["Uyarı", "WARNING", TriangleAlertIcon],
  ["Dikkat", "CAUTION", OctagonAlertIcon],
];

/** A Markdown text field with a toolbar and preview. Other props go to the textarea. */
export function MarkdownEditor({
  value: valueProp,
  defaultValue = "",
  onValueChange,
  views = ["write", "split", "preview"],
  defaultView = "write",
  height = "min(28rem, 75dvh)",
  label,
  placeholder: ownPlaceholder,
  emptyText: ownEmptyText,
  onSave,
  headingOffset,
  idPrefix = "onizleme-",
  renderLink,
  resolveImage,
  disabled,
  readOnly,
  onKeyDown,
  onSelect,
  className,
  ...props
}: Omit<ComponentProps<"textarea">, "value" | "defaultValue" | "onChange" | "children" | "ref"> &
  Pick<ComponentProps<typeof Markdown>, "headingOffset" | "idPrefix" | "renderLink" | "resolveImage"> & {
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    /** The views offered; "split" shows only when the editor is wide. */
    views?: readonly MarkdownEditorView[];
    defaultView?: MarkdownEditorView;
    /** CSS height of the whole editor. */
    height?: string;
    /** Accessible name of the field; "Markdown metni" unless an id or aria-labelledby is given. */
    label?: string;
    emptyText?: string;
    /** ⌘/Ctrl+S in the text. */
    onSave?: (value: string) => void;
  }) {
  const say = useKitWords();
  const placeholder = ownPlaceholder ?? say("Markdown yazın…");
  const emptyText = ownEmptyText ?? say("Önizlenecek metin yok.");
  const [own, setOwn] = useState(defaultValue);
  const value = valueProp ?? own;
  const [view, setView] = useState(views.includes(defaultView) ? defaultView : (views[0] ?? "write"));
  const [cursor, setCursor] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  // Escape lets the next Tab leave a list instead of indenting it.
  const escaped = useRef(false);
  const preview = useDeferredValue(value);
  const previewScroll = useScrolls();
  const locked = disabled || readOnly || view === "preview";
  const stats = markdownStats(value, cursor);

  const apply = (command: Command) => {
    const el = area.current;
    if (!el || el.disabled || el.readOnly) return false;
    const edit = command(el.value, el.selectionStart, el.selectionEnd);
    if (!edit) return false;
    el.focus();
    el.setSelectionRange(edit.from, edit.to);
    // execCommand is deprecated, yet the only way to change a field and keep ⌘Z.
    const done = edit.insert
      ? document.execCommand("insertText", false, edit.insert)
      : edit.from === edit.to || document.execCommand("delete");
    if (!done) {
      el.setRangeText(edit.insert, edit.from, edit.to, "end");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    el.setSelectionRange(edit.selStart, edit.selEnd);
    setCursor(edit.selEnd);
    return true;
  };

  const history = (command: "undo" | "redo") => {
    area.current?.focus();
    document.execCommand(command);
  };

  // A menu hands focus back to its button as it closes; edit after that.
  const fromMenu = (command: Command) => () => {
    const host = root.current;
    let timer = 0;
    const run = () => {
      window.clearTimeout(timer);
      host?.removeEventListener("focusin", returned);
      apply(command);
    };
    const returned = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(run);
    };
    host?.addEventListener("focusin", returned);
    timer = window.setTimeout(run, 500);
  };

  const keys = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.nativeEvent.isComposing || e.key === "Shift") return;
    const released = escaped.current;
    escaped.current = e.key === "Escape";
    const shortcut = markShortcuts.find(([combo]) => matchesShortcut(e, combo));
    if (shortcut) {
      e.preventDefault();
      apply(shortcut[1]);
      return;
    }
    if (onSave && matchesShortcut(e, "mod+s")) {
      e.preventDefault();
      onSave(value);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Enter" && !e.shiftKey) {
      if (apply((text, start, end) => (start === end ? continueList(text, start) : null))) e.preventDefault();
    } else if (e.key === "Tab" && !released) {
      if (apply((text, start, end) => indentList(text, start, end, e.shiftKey))) e.preventDefault();
    }
  };

  const button = (icon: LucideIcon, name: string, command: Command, combo?: string) => (
    <ToolbarButton
      icon={icon}
      label={combo ? `${name} (${formatShortcut(combo)})` : name}
      aria-keyshortcuts={combo ? ariaShortcut(combo) : undefined}
      disabled={locked}
      onClick={() => apply(command)}
    />
  );

  return (
    <div
      ref={root}
      data-slot="markdown-editor"
      className={cn("card @container flex min-w-0 flex-col overflow-hidden", className)}
      style={{ height }}
    >
      <div className="flex shrink-0 items-center gap-1 border-b px-1.5 py-1">
        <div className="flex min-w-0 flex-1">
          <Toolbar
            aria-label={say("Biçimlendirme")}
            // Icon buttons keep a touch width on phones (DESIGN.md M2).
            // A narrow editor on a desktop wraps its tools; phones scroll them.
            className="min-w-0 border-0 bg-transparent p-0 shadow-none max-md:[&_button]:min-w-9 md:h-auto md:max-w-full md:shrink md:flex-wrap md:[&_button]:h-(--control-h-sm)"
          >
            <ToolbarButton
              icon={Undo2Icon}
              label={say("Geri al")}
              disabled={locked}
              onClick={() => history("undo")}
            />
            <ToolbarButton
              icon={Redo2Icon}
              label={say("Yinele")}
              disabled={locked}
              onClick={() => history("redo")}
            />
            <ToolbarSeparator />
            <ToolbarMenu
              icon={HeadingIcon}
              label={say("Başlık")}
              align="start"
              disabled={locked}
              entries={headings.map(([name, kind]) => ({
                label: say(name),
                onSelect: fromMenu(style(kind)),
              }))}
            />
            {button(BoldIcon, say("Kalın"), mark("bold"), "mod+b")}
            {button(ItalicIcon, say("Eğik"), mark("italic"), "mod+i")}
            {button(StrikethroughIcon, say("Üstü çizili"), mark("strike"))}
            {button(CodeIcon, say("Satır içi kod"), mark("code"), "mod+e")}
            <ToolbarSeparator />
            {button(ListIcon, say("Madde listesi"), style("bullet"))}
            {button(ListOrderedIcon, say("Numaralı liste"), style("numbered"))}
            {button(ListTodoIcon, say("Görev listesi"), style("task"))}
            {button(QuoteIcon, say("Alıntı"), style("quote"))}
            <ToolbarMenu
              icon={MessageSquareWarningIcon}
              label={say("Uyarı kutusu")}
              align="start"
              disabled={locked}
              entries={callouts.map(([name, kind, icon]) => ({
                label: say(name),
                icon,
                onSelect: fromMenu((text, start, end) => insertCallout(text, start, end, kind)),
              }))}
            />
            <ToolbarSeparator />
            {button(LinkIcon, say("Bağlantı"), (text, start, end) => insertLink(text, start, end), "mod+k")}
            {button(ImageIcon, say("Görsel"), (text, start, end) => insertLink(text, start, end, true))}
            {button(SquareCodeIcon, say("Kod bloğu"), (text, start, end) =>
              insertSnippet(text, start, end, "codeBlock"),
            )}
            {button(TableIcon, say("Tablo"), (text, start, end) => insertSnippet(text, start, end, "table"))}
            {button(MinusIcon, say("Yatay çizgi"), (text, start, end) =>
              insertSnippet(text, start, end, "rule"),
            )}
          </Toolbar>
        </div>
        {views.length > 1 ? (
          <Toolbar
            aria-label={say("Görünüm")}
            // Without a preview to switch to, a narrow editor has one view only.
            className={cn("shrink-0 max-md:shrink-0", !views.includes("preview") && "@max-3xl:hidden")}
          >
            <ToolbarToggleGroup
              type="single"
              value={view}
              onValueChange={(next) => {
                if (next) setView(next as MarkdownEditorView);
              }}
            >
              {views.map((name) => (
                <ToolbarToggleItem
                  key={name}
                  value={name}
                  icon={viewLabels[name].icon}
                  label={say(viewLabels[name].label)}
                  // Narrow, a split view shows the text alone: "Yaz" is what is on.
                  className={cn(
                    name === "split" && "@max-3xl:hidden",
                    name === "write" &&
                      view === "split" &&
                      "@max-3xl:bg-(--surface-selected) @max-3xl:text-strong",
                  )}
                />
              ))}
            </ToolbarToggleGroup>
          </Toolbar>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Stays mounted in the preview, so its undo history survives. */}
        <textarea
          // A field with an id or a labelledby is named by its Label or Field.
          aria-label={label ?? (props.id || props["aria-labelledby"] ? undefined : "Markdown metni")}
          spellCheck={false}
          {...props}
          ref={area}
          hidden={view === "preview"}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          onChange={(e) => {
            if (valueProp === undefined) setOwn(e.target.value);
            setCursor(e.target.selectionEnd);
            onValueChange?.(e.target.value);
          }}
          onSelect={(e) => {
            setCursor(e.currentTarget.selectionEnd);
            onSelect?.(e);
          }}
          onKeyDown={keys}
          className="h-full min-w-0 flex-1 basis-0 resize-none bg-transparent px-4 py-3 font-mono text-base text-foreground leading-7 outline-none placeholder:text-muted-foreground focus-visible:shadow-[inset_var(--focus-shadow)] disabled:opacity-60 md:text-sm md:leading-6"
        />
        {view === "write" ? null : (
          <div
            data-slot="markdown-editor-preview"
            data-markdown-scroll=""
            ref={previewScroll.ref}
            // Focusable while it scrolls, so a keyboard can scroll a long preview.
            tabIndex={previewScroll.scrolls ? 0 : undefined}
            className={cn(
              "relative min-w-0 flex-1 basis-0 overflow-y-auto px-4 py-3 outline-none focus-visible:shadow-[inset_var(--focus-shadow)]",
              view === "split" && "hidden border-l bg-(--surface-muted)/30 @3xl:block",
            )}
          >
            {preview.trim() ? (
              <Markdown
                source={preview}
                headingOffset={headingOffset}
                idPrefix={idPrefix}
                renderLink={renderLink}
                resolveImage={resolveImage}
              />
            ) : (
              <p className="py-8 text-center text-muted-foreground text-sm">{emptyText}</p>
            )}
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-x-3 whitespace-nowrap border-t px-3 py-1.5 text-muted-foreground text-xs tabular">
        {view === "preview" ? null : (
          <span>{say("Satır {0}, sütun {1}", formatNumber(stats.line), formatNumber(stats.column))}</span>
        )}
        <span className="ml-auto">{say("{0} sözcük", formatNumber(stats.words))}</span>
        <span>{say("{0} karakter", formatNumber(stats.characters))}</span>
      </div>
    </div>
  );
}
