import {
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  CARET_ROOM,
  normalizeTemplate,
  sameTemplate,
  type TemplatePart,
  type TemplateValue,
  templateText,
} from "../lib/template";
import { cn } from "../lib/utils";

/*
 * A text with places in it that are filled in later, as in a form letter: the
 * places stand in the text as chips, are walked over and deleted like one
 * letter, and nobody has to learn how one is written.
 *
 *   <TemplateField label="Metin" value={["Sayın ", { id: "ad" }, ","]} onValueChange={setText}
 *     token={(id) => ({ label: names[id] })} ref={field} />
 *   <Button onClick={() => field.current?.insert({ id: "ad" })}>Ad</Button>
 */

/** How a place in the text looks. */
export type TemplateToken = {
  label: string;
  title?: string;
  /** Nobody knows this one: it is marked as wrong. */
  invalid?: boolean;
};

/** What an application may ask of the field. */
export type TemplateFieldHandle = {
  focus: () => void;
  /** Puts a piece of text or a place where the caret is, or was last; a place gets a space before it when it follows a letter. */
  insert: (part: TemplatePart) => void;
};

const tokenClass =
  "mx-px inline-block cursor-default select-none whitespace-nowrap rounded-sm bg-(--surface-brand-subtle) px-1 text-(--text-brand) [font-size:0.95em]";
const invalidClass = "bg-(--status-danger-bg) text-(--status-danger-fg)";

/** How long the typing of one step of the history may rest, in milliseconds. */
const STEP = 600;

/** A text field with named places in it. */
export function TemplateField({
  value,
  onValueChange,
  token,
  label,
  placeholder,
  multiline = false,
  readOnly = false,
  autoFocus = false,
  onEnter,
  onEscape,
  onTokenPress,
  askOn,
  onAsk,
  bare = false,
  ref,
  className,
  style,
  ...aria
}: {
  value: TemplateValue;
  onValueChange: (value: TemplatePart[]) => void;
  /** What a place is called. */
  token: (id: string) => TemplateToken;
  /** Accessible name. */
  label: string;
  placeholder?: string;
  /** Enter begins a new line; otherwise only Shift with it does. */
  multiline?: boolean;
  readOnly?: boolean;
  /** Takes the focus when it appears, with everything in it selected. */
  autoFocus?: boolean;
  /** Enter was pressed and is not a new line. */
  onEnter?: () => void;
  onEscape?: () => void;
  onTokenPress?: (id: string) => void;
  /** A letter that asks for a place instead of being typed, such as "[". */
  askOn?: string;
  /** The letter was typed; the rectangle is that of the caret. */
  onAsk?: (caret: DOMRect) => void;
  /** Without the frame of a field, for a text that is edited where it stands. */
  bare?: boolean;
  ref?: Ref<TemplateFieldHandle>;
  className?: string;
  style?: CSSProperties;
  "aria-describedby"?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const caret = useRef<Range | null>(null);
  const past = useRef<{ value: TemplatePart[]; at: number }[]>([]);
  const future = useRef<TemplatePart[][]>([]);
  const now = useRef({ value, token, onValueChange });
  now.current = { value, token, onValueChange };
  // Drawn once by React, for a page made on a server; from then on the browser owns what is in the field.
  const [first] = useState(() =>
    normalizeTemplate(value).map((part, index) =>
      typeof part === "string" ? (
        part
      ) : (
        // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of a text have no names.
        <span key={index} contentEditable={false} data-token={part.id} className={tokenClass}>
          {token(part.id).label}
        </span>
      ),
    ),
  );

  const draw = useCallback((parts: TemplateValue) => {
    const field = box.current;
    if (field) field.replaceChildren(...nodesOf(parts, now.current.token));
  }, []);

  // A value that did not come from here is drawn; one that did is there already.
  useLayoutEffect(() => {
    const field = box.current;
    if (field && (!sameTemplate(read(field), value) || field.dataset.drawn === undefined)) {
      field.dataset.drawn = "";
      draw(value);
    }
  }, [value, draw]);

  // The name of a place may be known only later.
  useEffect(() => {
    for (const element of box.current?.querySelectorAll<HTMLElement>("[data-token]") ?? [])
      dress(element, token(element.dataset.token ?? ""));
  }, [token]);

  useEffect(() => {
    const field = box.current;
    if (!autoFocus || !field) return;
    // After what is there: whoever comes to add a word or a place loses nothing.
    field.focus();
    toEnd(field);
  }, [autoFocus]);

  const write = (next: TemplatePart[], step = true) => {
    const { value: before, onValueChange: tell } = now.current;
    if (sameTemplate(before, next)) return;
    if (step) {
      const last = past.current[past.current.length - 1];
      const at = Date.now();
      if (!last || at - last.at > STEP) past.current.push({ value: normalizeTemplate(before), at });
      else last.at = at;
      future.current = [];
    }
    tell(next);
  };
  const emit = () => {
    if (box.current) write(read(box.current));
  };
  const back = (forth: boolean) => {
    const [from, to] = [past.current, future.current];
    const next = forth ? to.pop() : from.pop()?.value;
    if (!next) return;
    if (forth) from.push({ value: normalizeTemplate(now.current.value), at: 0 });
    else to.push(normalizeTemplate(now.current.value));
    draw(next);
    write(next, false);
    toEnd(box.current);
  };

  const remember = () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && box.current?.contains(selection.anchorNode))
      caret.current = selection.getRangeAt(0).cloneRange();
  };
  const put = (part: TemplatePart) => {
    const field = box.current;
    if (!field) return;
    const range = rangeIn(field, caret.current);
    range.deleteContents();
    // A name is no part of the word before it.
    const before = document.createRange();
    before.selectNodeContents(field);
    before.setEnd(range.startContainer, range.startOffset);
    const apart = typeof part !== "string" && /[\p{L}\p{N}]$/u.test(before.toString());
    const nodes = nodesOf(apart ? [" ", part] : [part], now.current.token);
    const last = nodes[nodes.length - 1];
    for (const node of [...nodes].reverse()) range.insertNode(node);
    const selection = window.getSelection();
    if (last) {
      range.setStartAfter(last);
      range.collapse(true);
    }
    selection?.removeAllRanges();
    selection?.addRange(range);
    caret.current = range.cloneRange();
    // A step of its own: undo takes back the place and not the words before it.
    const step = past.current[past.current.length - 1];
    if (step) step.at = 0;
    emit();
    const after = past.current[past.current.length - 1];
    if (after) after.at = 0;
  };

  useImperativeHandle(ref, () => ({
    focus: () => {
      box.current?.focus();
      toEnd(box.current);
    },
    insert: (part) => {
      box.current?.focus();
      put(part);
    },
  }));

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const mod = e.ctrlKey || e.metaKey;
    if (e.nativeEvent.isComposing) return;
    if (mod && !e.altKey && (e.key.toLowerCase() === "z" || e.key.toLowerCase() === "y")) {
      e.preventDefault();
      e.stopPropagation();
      back(e.shiftKey || e.key.toLowerCase() === "y");
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (multiline || e.shiftKey) {
        remember();
        put("\n");
      } else onEnter?.();
    } else if (e.key === "Escape" && onEscape) {
      e.preventDefault();
      e.stopPropagation();
      onEscape();
    } else if ((e.key === "Backspace" || e.key === "Delete") && !mod) {
      const beside = placeBeside(e.key === "Backspace");
      if (beside && box.current?.contains(beside)) {
        e.preventDefault();
        beside.remove();
        emit();
      }
    } else if (askOn && e.key === askOn && onAsk && !readOnly) {
      e.preventDefault();
      remember();
      onAsk(caretBox(box.current));
    }
  };

  const empty = normalizeTemplate(value).length === 0;
  return (
    // biome-ignore lint/a11y/useSemanticElements: no field of HTML has anything but letters in it.
    <div
      ref={box}
      role="textbox"
      tabIndex={0}
      aria-label={label}
      aria-multiline={multiline || undefined}
      aria-readonly={readOnly || undefined}
      aria-placeholder={placeholder}
      data-slot="template-field"
      data-empty={empty || undefined}
      data-placeholder={placeholder}
      contentEditable={!readOnly}
      suppressContentEditableWarning
      spellCheck={false}
      onInput={emit}
      onKeyDown={onKeyDown}
      onKeyUp={remember}
      onMouseUp={remember}
      onBlur={remember}
      onPaste={(e: ClipboardEvent<HTMLDivElement>) => {
        e.preventDefault();
        remember();
        const text = e.clipboardData.getData("text/plain");
        put(multiline ? text.replaceAll("\r", "") : text.replace(/\s*[\r\n]+\s*/g, " "));
      }}
      // A place that was dragged would leave its name behind and lose what it stands for.
      onDrop={(e) => e.preventDefault()}
      onClick={(e) => {
        const id = e.target instanceof HTMLElement ? e.target.dataset.token : undefined;
        if (id !== undefined) onTokenPress?.(id);
      }}
      className={cn(
        "wrap-anywhere min-w-0 cursor-text whitespace-pre-wrap outline-none data-[empty]:before:pointer-events-none data-[empty]:before:text-subtle data-[empty]:before:content-[attr(data-placeholder)]",
        !bare &&
          "w-full rounded-md border border-(--input-border) bg-(--input-bg) px-2.5 py-1.5 text-base transition-[box-shadow,border-color] duration-(--duration-fast) hover:border-(--input-border-hover) focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow-bordered) md:text-sm",
        onTokenPress && "[&_[data-token]]:cursor-pointer",
        className,
      )}
      style={style}
      {...aria}
    >
      {first}
    </div>
  );
}

/** What a value reads as in one line, for a list or a button. */
export function templateSummary(value: TemplateValue, token: (id: string) => TemplateToken): string {
  return templateText(value, (id) => token(id).label)
    .replace(/\s+/g, " ")
    .trim();
}

function dress(element: HTMLElement, { label, title, invalid }: TemplateToken) {
  if (element.textContent !== label) element.textContent = label;
  element.title = title ?? "";
  element.className = cn(tokenClass, invalid && invalidClass);
}

/** The pieces of a value as the browser edits them. A place has room for the caret on both its sides. */
function nodesOf(parts: TemplateValue, token: (id: string) => TemplateToken): Node[] {
  return normalizeTemplate(parts).flatMap((part, index, all): Node[] => {
    if (typeof part === "string") return [document.createTextNode(part)];
    const element = document.createElement("span");
    element.contentEditable = "false";
    element.dataset.token = part.id;
    dress(element, token(part.id));
    const before = typeof all[index - 1] === "string" ? [] : [document.createTextNode(CARET_ROOM)];
    const after = index === all.length - 1 ? [document.createTextNode(CARET_ROOM)] : [];
    return [...before, element, ...after];
  });
}

/** The value of what is in the field, whatever elements a browser made of it. */
function read(field: Node): TemplatePart[] {
  const parts: TemplatePart[] = [];
  const walk = (node: Node) => {
    for (const child of node.childNodes) {
      if (child instanceof Text) parts.push(child.data);
      else if (!(child instanceof HTMLElement)) continue;
      else if (child.dataset.token !== undefined) parts.push({ id: child.dataset.token });
      else if (child.tagName === "BR") parts.push("\n");
      else {
        // A browser may put a line into an element of its own.
        if (child.tagName === "DIV" && parts.length > 0) parts.push("\n");
        walk(child);
      }
    }
  };
  walk(field);
  const value = normalizeTemplate(parts);
  // What a browser leaves behind in a field that was emptied.
  return value.length === 1 && value[0] === "\n" ? [] : value;
}

function toEnd(field: HTMLElement | null) {
  if (!field) return;
  const selection = window.getSelection();
  selection?.selectAllChildren(field);
  if (selection?.rangeCount) selection.collapseToEnd();
}

/** The remembered range while it is still in the field, else its end. */
function rangeIn(field: HTMLElement, kept: Range | null): Range {
  if (kept && field.contains(kept.commonAncestorContainer)) return kept.cloneRange();
  const range = document.createRange();
  range.selectNodeContents(field);
  range.collapse(false);
  return range;
}

/** The place right before or after the caret, when there is nothing but room for the caret between them. */
function placeBeside(before: boolean): HTMLElement | null {
  const selection = window.getSelection();
  if (!selection?.isCollapsed || !selection.anchorNode) return null;
  const { anchorNode, anchorOffset } = selection;
  let node: Node | null;
  if (anchorNode instanceof Text) {
    const rest = before ? anchorNode.data.slice(0, anchorOffset) : anchorNode.data.slice(anchorOffset);
    if (rest.replaceAll(CARET_ROOM, "") !== "") return null;
    node = before ? anchorNode.previousSibling : anchorNode.nextSibling;
  } else node = anchorNode.childNodes[before ? anchorOffset - 1 : anchorOffset] ?? null;
  while (node instanceof Text && node.data.replaceAll(CARET_ROOM, "") === "")
    node = before ? node.previousSibling : node.nextSibling;
  return node instanceof HTMLElement && node.dataset.token !== undefined ? node : null;
}

function caretBox(field: HTMLElement | null): DOMRect {
  const selection = window.getSelection();
  const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
  const rect = range?.getBoundingClientRect?.();
  // An empty line has no rectangle of its own.
  return rect && (rect.width > 0 || rect.height > 0)
    ? rect
    : (field?.getBoundingClientRect() ?? new DOMRect());
}
