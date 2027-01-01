import {
  CheckIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  ListPlusIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import {
  type ChangeEvent,
  Children,
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  createContext,
  type KeyboardEvent,
  memo,
  type ReactNode,
  type Ref,
  type RefObject,
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { formatNumber } from "../lib/format";
import { usePortalContainer } from "../lib/fullscreen";
import {
  afterEnter,
  findLines,
  gapFor,
  isWholeCode,
  type LedgerCell,
  type LedgerGap,
  type LedgerLine,
  type LedgerSide,
  ledgerGap,
  ledgerSums,
} from "../lib/ledger-lines";
import { type AmountFormat, formatAmount, maskAmount } from "../lib/money";
import { useIsNarrow } from "../lib/use-mobile";
import { useVirtualizer } from "../lib/use-virtual";
import { cn } from "../lib/utils";
import { type KitSay, useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ActionMenu } from "./action-menu";
import { CurrencyInput } from "./currency-input";
import { Drawer, DrawerBody, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "./drawer";
import { Field } from "./field";
import { SearchInput } from "./input-group";
import { OverflowTip } from "./overflow-tip";
import { Segmented } from "./segmented";
import { Spinner } from "./spinner";

/*
 * The sheet of a ledger, as the printed form has it: fields at the top, below them lines with a code and an amount on one of two
 * sides, the sums of both, and what belongs to the whole at the foot. All of it stands between the same vertical lines. Somebody
 * types the lines with the keyboard alone: a part of a code or of its name finds the code, Enter leads from cell to cell, "="
 * writes what the sides still lack, and an empty line always waits at the end. A long sheet scrolls in itself, with its fields
 * and its sums in sight, only the lines in view are drawn, and a search among the names of the columns finds a line.
 *
 *   <LedgerSheet
 *     caption="Fişin satırları"
 *     lines={lines}
 *     onLinesChange={setLines}
 *     search={(text, signal) => findAccounts(text, signal)}
 *     head={
 *       <>
 *         <LedgerField from="code" label="İşlemin günü" required><DatePicker value={day} onValueChange={setDay} /></LedgerField>
 *         <LedgerField from="name" to="text" label="Açıklama"><Input value={text} onChange={…} /></LedgerField>
 *       </>
 *     }
 *     aside={<LedgerNumber label="Yevmiye no" value="1.204" note="kaydedince kesinleşir" />}
 *     foot={<LedgerRow title="İlgililer"><LedgerEntry label="Alacaklı">Yıldız Kırtasiye</LedgerEntry></LedgerRow>}
 *   />
 *
 * Without `onLinesChange` the sheet is only read. Amounts of a plan or a budget, each in a row that exists, are an EntryTable.
 */

/** A code that the search of a sheet found. */
export type LedgerChoice = {
  code: string;
  name: string;
  /** Tells codes with similar names apart in the list, such as the last digits of an IBAN. */
  detail?: string;
  /** What the record behind the code says on the line, such as the name of its bank. */
  subject?: string;
  /** What tells that record apart, such as the last digits of an IBAN. */
  mark?: string;
  /** What is on the code now. */
  amount?: number;
};

/** Found codes below the one that they share, such as the accounts at one bank. */
export type LedgerChoiceGroup = {
  code: string;
  name: string;
  amount?: number;
  choices: readonly LedgerChoice[];
};

/** What a search found. */
export type LedgerChoices = {
  groups: readonly LedgerChoiceGroup[];
  /** More was found than is shown. */
  hasMore?: boolean;
};

/** Finds the codes for what somebody typed: the beginning of a code, or words of a name. */
export type LedgerSearch = (text: string, signal: AbortSignal) => Promise<LedgerChoices>;

/** What is wrong in the cells of the lines, by the `id` of each line. */
export type LedgerErrors = Readonly<Record<string, Partial<Record<LedgerCell, string>>>>;

/** The words of a sheet. */
export type LedgerLabels = {
  code: string;
  name: string;
  text: string;
  debit: string;
  credit: string;
  /** In the empty line at the end: what somebody can type there. */
  empty: string;
  /** Above the lines that follow from the others. */
  added: string;
};

/** What a page can do with a sheet: lead to a cell, such as the one that a message is about. */
export type LedgerSheetHandle = {
  /** Puts the focus into a cell of a line, by its place from 0 on. */
  focusLine: (index: number, cell?: LedgerCell) => void;
};

/** Props of `LedgerSheet`. */
export type LedgerSheetProps = Omit<ComponentProps<"div">, "children" | "onChange"> & {
  /** What the lines are, for screen readers. */
  caption: string;
  /** The fields above the lines: `LedgerField`. */
  head?: ReactNode;
  /** Beside the fields, over the two sides: `LedgerNumber`. */
  aside?: ReactNode;
  lines: readonly LedgerLine[];
  /** Takes the lines after a change. Without it the sheet is only read. */
  onLinesChange?: (lines: LedgerLine[]) => void;
  search?: LedgerSearch;
  /** Lines that follow from the others and that nobody types. Many of them stay closed until somebody opens them. */
  added?: readonly LedgerLine[];
  /** At the end of the heading of the added lines, such as a button that leaves them out. */
  addedAction?: ReactNode;
  errors?: LedgerErrors;
  /** How a code is written, such as with its account in bold; `quiet` where nobody types it. */
  formatCode?: (code: string, quiet: boolean) => ReactNode;
  /** The signs of the groups in the list of codes. */
  groupIcon?: (group: LedgerChoiceGroup) => ComponentType<{ className?: string }> | undefined;
  /** Beside the check of both sides: what else is settled or missing. */
  checks?: ReactNode;
  /** Below the sums: `LedgerRow`. */
  foot?: ReactNode;
  labels?: Partial<LedgerLabels>;
  handle?: Ref<LedgerSheetHandle>;
  /** Forces the phone (true) or desktop (false) layout. */
  mobile?: boolean;
};

const columns = "group-data-wide/ledger:grid group-data-wide/ledger:grid-cols-(--ledger-columns)";
const rule = "border-(--border-subtle)";
const cell = cn("flex min-w-0 items-center px-3 group-data-wide/ledger:border-r", rule);
// As on ruled paper: a double line before the amounts.
const sides =
  "group-data-wide/ledger:border-l-[3px] group-data-wide/ledger:border-l-(--border-default) group-data-wide/ledger:border-double";
/** How many added lines are in sight by themselves. */
const mostOpen = 8;
/** With more lines than this nobody sees them all at once: the sum says how many there are, and a search finds one. */
const mostSeen = 16;
/** As many lines as a phone draws at once. */
const phoneStep = 60;

/** The cell is the frame of its control, so the control gives up its own. */
const bare = cn(
  "[--input-bg-invalid:transparent] [--input-bg:transparent] [--input-border-focus:transparent] [--input-border-hover:transparent] [--input-border-invalid:transparent] [--input-border:transparent]",
  "[--focus-shadow-bordered:0_0_transparent] [--focus-shadow-inset:0_0_transparent] [--focus-shadow:0_0_transparent] [--radius-md:0px] [--shadow-focus-danger-bordered:0_0_transparent]",
);

const LedgerWords = createContext<LedgerLabels | null>(null);

function useLabels(own: Partial<LedgerLabels> | undefined, say: KitSay): LedgerLabels {
  return useMemo(
    () => ({
      code: say("Hesap kodu"),
      name: say("Hesap adı"),
      text: say("İlgilisi"),
      debit: say("Borç"),
      credit: say("Alacak"),
      empty: say("Kod ya da hesap adı"),
      added: say("Eklenen satırlar"),
      ...own,
    }),
    [own, say],
  );
}

const amountFormat = (say: KitSay): AmountFormat => {
  const decimalSeparator = say(",");
  return { decimalSeparator, groupSeparator: decimalSeparator === "," ? "." : ",", fractionDigits: 2 };
};

/** What a cell asks of the sheet. It stays the same object, so a line is drawn again only when it changes itself. */
type Sheet = {
  change: (id: string, patch: Partial<LedgerLine>) => void;
  /** Leads on from a cell, as Enter does; `patch` is what the same press has just written into the line. */
  next: (id: string, cell: LedgerCell, patch?: Partial<LedgerLine>) => void;
  /** Leads to the same cell of another line. */
  move: (id: string, cell: LedgerCell, by: 1 | -1) => void;
  focus: (id: string, cell: LedgerCell) => void;
  insertAbove: (id: string) => void;
  remove: (id: string) => void;
  /** Gives the focus to the line that the last change left, once the menu that made it has closed. */
  resume: () => void;
  search: LedgerSearch | undefined;
};

/** The sheet of a ledger with its fields, lines, sums, and foot; see the notes at the top of this file. */
export function LedgerSheet({
  caption,
  head,
  aside,
  lines,
  onLinesChange,
  search,
  added = [],
  addedAction,
  errors,
  formatCode,
  groupIcon,
  checks,
  foot,
  labels: ownLabels,
  handle,
  mobile,
  className,
  style,
  ...props
}: LedgerSheetProps) {
  const say = useKitWords();
  const labels = useLabels(ownLabels, say);
  const box = useRef<HTMLDivElement>(null);
  // Its columns need the room of a tablet. In less, each line is a block.
  const isNarrow = useIsNarrow(box, 48, mobile);
  const headBox = useRef<HTMLDivElement>(null);
  const headHeight = useHeight(headBox);
  const isTyped = onLinesChange !== undefined;

  // The empty line at the end becomes a line with its first content, and keeps its place on the page and the focus.
  const [blankId, setBlankId] = useState(newId);
  const blank = useMemo<LedgerLine>(
    () => ({ id: blankId, code: "", name: "", text: "", debit: null, credit: null }),
    [blankId],
  );
  // What a search found stays in sight while somebody changes it, also when it has other words afterwards.
  const [sought, setSought] = useState<{ text: string; ids: ReadonlySet<string> | null }>(nothingSought);
  const { ids } = sought;
  const typed = useMemo(() => {
    if (ids) return lines.filter((line) => ids.has(line.id));
    return isTyped ? [...lines, blank] : [...lines];
  }, [ids, isTyped, lines, blank]);
  const places = useMemo(() => new Map(lines.map((line, index) => [line.id, index + 1])), [lines]);
  const follows = useMemo(() => {
    const numbered = added.map((line, index) => ({ line, at: lines.length + index + 1 }));
    return ids ? numbered.filter(({ line }) => ids.has(line.id)) : numbered;
  }, [ids, added, lines.length]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isOpen, setOpen] = useState(false);
  const showsAdded = ids !== null || isOpen || added.length <= mostOpen;

  const own = ledgerSums(lines);
  const all = ledgerSums([...lines, ...added]);
  const gap = ledgerGap(own);
  const format = amountFormat(say);
  const money = (amount: number) => formatAmount(amount, format);
  const longest = money(Math.max(all.debit, all.credit)).length;

  const seek = (text: string) =>
    setSought(
      text.trim() === ""
        ? { text, ids: null }
        : { text, ids: new Set(findLines([...lines, ...added], text, format).map(({ id }) => id)) },
    );
  const finderBox = useRef<HTMLSpanElement>(null);
  const finder =
    lines.length + added.length > mostSeen || sought.text !== "" ? (
      <span ref={finderBox} className="contents">
        <SearchInput
          value={sought.text}
          onValueChange={seek}
          placeholder={say("Satırlarda ara")}
          aria-label={say("Satırlarda ara")}
          className="group-data-wide/ledger:h-7 group-data-wide/ledger:min-w-0 group-data-wide/ledger:max-w-48 group-data-wide/ledger:[&_input]:text-xs group-data-wide/ledger:[&_svg]:size-3.5"
        />
      </span>
    ) : null;
  const isNowhere = ids !== null && typed.length + follows.length === 0;

  const count = typed.length + (follows.length > 0 ? 1 + (showsAdded ? follows.length : 0) : 0);
  const virtual = useVirtualizer({
    count,
    estimate: 40,
    // Somebody may look at other lines in the middle of one, which then keeps the focus and what stands in it.
    keep: activeId === null ? undefined : typed.findIndex((line) => line.id === activeId),
    scrollRef: box,
  });

  /** The cell that gets the focus once its line is drawn; without an `id` that of the empty line. */
  const wanted = useRef<{ id: string | null; cell: LedgerCell } | null>(null);
  /** Where the focus goes on after a line came or went. */
  const beside = useRef<string | null>(null);
  const [, redraw] = useState(0);
  const cellAt = (id: string, at: LedgerCell) =>
    box.current?.querySelector<HTMLInputElement>(`[data-line="${id}"] [data-cell="${at}"]`) ?? null;
  const focus = (id: string, at: LedgerCell) => {
    const field = cellAt(id, at);
    if (field) {
      field.focus();
      field.select();
      return;
    }
    wanted.current = { id, cell: at };
    virtual.scrollToIndex(
      typed.findIndex((line) => line.id === id),
      "center",
    );
    redraw((count) => count + 1);
  };
  useLayoutEffect(() => {
    const target = wanted.current;
    const field = target && cellAt(target.id ?? blankId, target.cell);
    if (!field) return;
    wanted.current = null;
    field.focus();
    field.select();
  });

  const focusFinder = () => finderBox.current?.querySelector("input")?.focus();

  const change = (id: string, patch: Partial<LedgerLine>) => {
    if (id === blankId) {
      onLinesChange?.([...lines, { ...blank, ...patch }]);
      setBlankId(newId());
    } else onLinesChange?.(lines.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  };
  const now: Sheet = {
    change,
    focus,
    next: (id, at, patch) => {
      const index = typed.findIndex((line) => line.id === id);
      const line = typed[index];
      if (!line) return;
      const to = afterEnter(at, { ...line, ...patch }, gapFor(lines, id));
      if (to !== "next-line") return focus(id, to);
      const below = typed[index + 1];
      if (below) focus(below.id, "code");
      // The empty line has just become a line, and the next empty one comes with it.
      else wanted.current = { id: null, cell: "code" };
    },
    move: (id, at, by) => {
      const other = typed[typed.findIndex((line) => line.id === id) + by];
      if (other) focus(other.id, at);
    },
    insertAbove: (id) => {
      const line = { ...blank, id: newId() };
      onLinesChange?.(lines.flatMap((other) => (other.id === id ? [line, other] : [other])));
      if (ids) setSought({ ...sought, ids: new Set([...ids, line.id]) });
      beside.current = line.id;
      wanted.current = { id: line.id, cell: "code" };
    },
    remove: (id) => {
      const index = typed.findIndex((line) => line.id === id);
      const next = typed[index + 1] ?? typed[index - 1];
      beside.current = next?.id ?? null;
      if (next) wanted.current = { id: next.id, cell: "code" };
      // It was the only one that a search had found.
      else focusFinder();
      onLinesChange?.(lines.filter((line) => line.id !== id));
    },
    resume: () => {
      if (beside.current) focus(beside.current, "code");
      else focusFinder();
    },
    search,
  };
  const drawn = useRef(now);
  useLayoutEffect(() => {
    drawn.current = now;
  });
  // Each line keeps this one object, whatever the sheet does in between.
  const [sheet] = useState<Sheet>(() => ({
    change: (...given) => drawn.current.change(...given),
    next: (...given) => drawn.current.next(...given),
    move: (...given) => drawn.current.move(...given),
    focus: (...given) => drawn.current.focus(...given),
    insertAbove: (id) => drawn.current.insertAbove(id),
    remove: (id) => drawn.current.remove(id),
    resume: () => drawn.current.resume(),
    get search() {
      return drawn.current.search;
    },
  }));

  const [openLine, setOpenLine] = useState<string | null>(null);
  useImperativeHandle(handle, () => ({
    focusLine: (index, at = "code") => {
      const line = lines[index] ?? blank;
      // The line may not be among those that a search found, so it ends first.
      if (ids) setSought(nothingSought);
      if (isNarrow) setOpenLine(line.id);
      else if (ids) requestAnimationFrame(() => drawn.current.focus(line.id, at));
      else focus(line.id, at);
    },
  }));

  const addedHead = (
    <AddedHead
      label={labels.added}
      count={added.length}
      isOpen={showsAdded}
      canClose={added.length > mostOpen && ids === null}
      action={addedAction}
      onToggle={() => setOpen(!isOpen)}
      sums={ledgerSums(added)}
      money={money}
    />
  );
  const draw = (index: number) => {
    const line = typed[index];
    if (line) {
      return (
        <SheetLine
          line={line}
          at={places.get(line.id) ?? lines.length + 1}
          isBlank={line.id === blankId}
          isTyped={isTyped}
          error={errors?.[line.id]}
          gap={line.id === activeId ? gapFor(lines, line.id) : null}
          sheet={sheet}
          formatCode={formatCode}
          groupIcon={groupIcon}
        />
      );
    }
    if (index === typed.length) return addedHead;
    const one = follows[index - typed.length - 1];
    return one ? <AddedLine {...one} formatCode={formatCode} money={money} /> : null;
  };

  const sum = (side: LedgerSide) => (
    <span
      className={cn(
        "flex items-center justify-end text-right font-semibold text-sm text-strong tabular group-data-narrow/ledger:flex-col group-data-narrow/ledger:items-end group-data-wide/ledger:px-3",
        side === "debit" && sides,
        side === "credit" && "group-data-narrow/ledger:hidden",
      )}
    >
      {side === "debit" ? (
        <span className="font-normal text-muted-foreground text-xs group-data-wide/ledger:hidden">
          {say("Toplam")}
        </span>
      ) : null}
      <span
        className={cn(
          "whitespace-nowrap",
          !gap &&
            own.debit > 0 &&
            "underline decoration-(--text-brand) decoration-1 decoration-double underline-offset-[5px]",
        )}
      >
        {money(all[side])}
      </span>
    </span>
  );

  return (
    <LedgerWords.Provider value={labels}>
      <div
        ref={box}
        data-slot="ledger-sheet"
        data-wide={isNarrow ? undefined : ""}
        data-narrow={isNarrow ? "" : undefined}
        className={cn(
          "group/ledger card relative isolate min-w-0",
          isNarrow ? "overflow-clip" : "overflow-y-auto overflow-x-clip",
          className,
        )}
        style={
          {
            "--ledger-amount": `${Math.max(9.75, 1.75 + longest * 0.47)}rem`,
            "--ledger-columns":
              "2.5rem minmax(9.5rem, 0.5fr) minmax(0, 1fr) minmax(0, 1.14fr) minmax(var(--ledger-amount), 0.45fr) minmax(var(--ledger-amount), 0.45fr)",
            // A cell that gets the focus comes out from under the fields and above the sums.
            scrollPaddingBlock: isNarrow ? undefined : `${headHeight}px 3.5rem`,
            ...style,
          } as CSSProperties
        }
        {...props}
      >
        <div
          ref={headBox}
          className="bg-card group-data-wide/ledger:sticky group-data-wide/ledger:top-0 group-data-wide/ledger:z-20"
        >
          {head || aside ? (
            <div className={cn("grid", columns)}>
              <div className="grid min-w-0 grid-cols-2 group-data-wide/ledger:col-span-4 group-data-wide/ledger:grid-cols-subgrid">
                {head}
              </div>
              <div
                className={cn(
                  "min-w-0 border-b bg-(--table-header-bg) group-data-narrow/ledger:order-first group-data-wide/ledger:col-span-2",
                  rule,
                  sides,
                )}
              >
                {aside}
              </div>
            </div>
          ) : null}
          <div
            className={cn(
              columns,
              "hidden h-9 border-b border-b-(--table-head-rule) bg-(--table-header-bg) text-(--table-head-fg) text-xs",
            )}
          >
            {/* Each cell below has its name for a screen reader. */}
            <span aria-hidden className={cell} />
            <span aria-hidden className={cell}>
              {labels.code}
            </span>
            <span aria-hidden className={cell}>
              {labels.name}
            </span>
            <span className={cn(cell, finder && "justify-between gap-3 pr-1")}>
              {/* The box gives way before the name of its column does. */}
              <span aria-hidden className={cn("truncate", finder && "shrink-0")}>
                {labels.text}
              </span>
              {isNarrow ? null : finder}
            </span>
            <span aria-hidden className={cn(cell, sides, "justify-end")}>
              {labels.debit}
            </span>
            <span aria-hidden className={cn(cell, "justify-end group-data-wide/ledger:border-r-0")}>
              {labels.credit}
            </span>
          </div>
        </div>
        {isNarrow && finder ? <div className={cn("border-b px-4 py-2", rule)}>{finder}</div> : null}
        {isNowhere ? (
          <p role="status" className={cn("border-b px-4 py-3 text-muted-foreground text-sm", rule)}>
            {say("Böyle bir satır yok.")}
          </p>
        ) : null}

        {isNarrow ? (
          <PhoneLines
            caption={caption}
            lines={ids ? typed : lines}
            places={places}
            isTyped={isTyped}
            canAdd={ids === null}
            errors={errors}
            added={follows}
            addedHead={addedHead}
            showsAdded={showsAdded}
            openId={openLine}
            onOpenChange={setOpenLine}
            blank={blank}
            sheet={sheet}
            gap={gap}
            formatCode={formatCode}
            money={money}
          />
        ) : (
          // biome-ignore lint/a11y/useSemanticElements: a list whose items are placed by themselves, which a table cannot be.
          <div
            role="list"
            aria-label={caption}
            className="relative"
            style={{ height: virtual.totalSize }}
            onFocus={(event) => {
              const line = event.target.closest<HTMLElement>("[data-line]")?.dataset.line;
              if (line) setActiveId(line);
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setActiveId(null);
            }}
            onKeyDown={(event) => {
              const act = { Delete: now.remove, Insert: now.insertAbove }[event.key];
              if (!act || !event.ctrlKey || activeId === null || !places.has(activeId)) return;
              event.preventDefault();
              act(activeId);
            }}
          >
            {virtual.items.map((item) => (
              // biome-ignore lint/a11y/useSemanticElements: see the list.
              <div
                key={keyAt(item.index, typed, follows)}
                ref={virtual.measure(item.index)}
                role="listitem"
                aria-setsize={count}
                aria-posinset={item.index + 1}
                className="absolute inset-x-0"
                style={{ top: item.start }}
              >
                {draw(item.index)}
              </div>
            ))}
          </div>
        )}

        <div
          className={cn(
            columns,
            "items-stretch border-t border-t-(--border-default) bg-card group-data-narrow/ledger:flex group-data-narrow/ledger:items-center group-data-narrow/ledger:justify-between group-data-narrow/ledger:px-4 group-data-narrow/ledger:py-3 group-data-wide/ledger:sticky group-data-wide/ledger:bottom-0 group-data-wide/ledger:z-10 group-data-wide/ledger:h-12",
          )}
        >
          <span className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1 text-sm group-data-wide/ledger:col-span-4 group-data-wide/ledger:flex-nowrap group-data-wide/ledger:px-3">
            <BalanceCheck
              gap={gap}
              isEmpty={own.debit === 0 && own.credit === 0}
              labels={labels}
              money={money}
            />
            {checks}
            <span className="ml-auto shrink-0 pl-2 text-muted-foreground group-data-narrow/ledger:hidden">
              {lines.length + added.length > mostSeen
                ? say("{0} satırın toplamı", formatNumber(lines.length + added.length))
                : say("Toplam")}
            </span>
          </span>
          {sum("debit")}
          {sum("credit")}
        </div>
        {foot}
        {/* A name that its cell cuts shows whole under the pointer. */}
        <OverflowTip box={box} item="[data-tip]" />
      </div>
    </LedgerWords.Provider>
  );
}

let lastId = 0;
const newId = () => {
  lastId += 1;
  return `line-${Date.now().toString(36)}-${lastId}`;
};

/** A line that follows from the others, with its number. */
type Follower = { line: LedgerLine; at: number };

const nothingSought = { text: "", ids: null };

const keyAt = (index: number, typed: readonly LedgerLine[], follows: readonly Follower[]) =>
  typed[index]?.id ??
  (index === typed.length ? "added" : `added-${follows[index - typed.length - 1]?.line.id}`);

function useHeight(box: RefObject<HTMLElement | null>): number {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const read = () => setHeight(element.offsetHeight);
    read();
    let frame = 0;
    // In the next frame: a layout that changes while the browser still tells of a change is an error in its console.
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [box]);
  return height;
}

/** Says whether both sides are equal, or what one of them lacks. */
function BalanceCheck({
  gap,
  isEmpty,
  labels,
  money,
}: {
  gap: LedgerGap;
  isEmpty: boolean;
  labels: LedgerLabels;
  money: (amount: number) => string;
}) {
  const say = useKitWords();
  if (isEmpty) return null;
  return (
    <span
      role="status"
      data-slot="ledger-balance"
      className="flex min-w-0 shrink-0 items-center gap-1.5 text-strong"
    >
      {gap ? (
        <>
          <CircleAlertIcon aria-hidden className="size-4 shrink-0 text-(--status-warning-fg)" />
          <span className="tabular">{say("{0} {1} eksik", labels[gap.side], money(gap.amount))}</span>
        </>
      ) : (
        <>
          <CheckIcon aria-hidden className="size-4 shrink-0 text-(--status-success-fg)" />
          {say("{0} ve {1} eşit", labels.debit, labels.credit.toLocaleLowerCase("tr"))}
        </>
      )}
    </span>
  );
}

const lineBox = cn(columns, "border-b text-sm group-data-wide/ledger:h-[max(var(--row-h),2.25rem)]", rule);
const numberCell = cn(
  cell,
  "justify-center bg-(--table-header-bg) px-0 text-muted-foreground text-xs tabular",
);
const typedCell = cn(
  "h-full w-full min-w-0 text-ellipsis bg-transparent px-3 text-sm text-strong outline-none placeholder:text-muted-foreground",
  "focus:shadow-[inset_0_0_0_2px_var(--border-brand)]",
  // An empty cell says what is wrong with it in its own place.
  "aria-invalid:placeholder:text-(--status-danger-fg)",
  "aria-invalid:bg-(--input-bg-invalid) aria-invalid:shadow-[inset_0_0_0_1px_var(--input-border-invalid)] aria-invalid:focus:shadow-[inset_0_0_0_2px_var(--destructive)]",
);

type Drawing = {
  formatCode: LedgerSheetProps["formatCode"];
  groupIcon: LedgerSheetProps["groupIcon"];
};

/** One line of a wide sheet: its number with what can be done with it, and its cells. */
const SheetLine = memo(function SheetLine({
  line,
  at,
  isBlank,
  isTyped,
  error,
  gap,
  sheet,
  formatCode,
  groupIcon,
}: Drawing & {
  line: LedgerLine;
  at: number;
  isBlank: boolean;
  isTyped: boolean;
  error: Partial<Record<LedgerCell, string>> | undefined;
  /** What the other lines leave open, while somebody is in this one. */
  gap: LedgerGap;
  sheet: Sheet;
}) {
  const say = useKitWords();
  const labels = useContext(LedgerWords) as LedgerLabels;
  const row = useRef<HTMLDivElement>(null);
  const [isWaiting, setWaiting] = useState(isBlank);
  /** Something was chosen in the menu of the line, after which the focus belongs to the line that it left. */
  const hasChosen = useRef(false);
  const choose = (action: (id: string) => void) => () => {
    hasChosen.current = true;
    action(line.id);
  };
  const isIdle = isBlank && isWaiting;
  const name = (part: string) => say("{0}. satır, {1}", at, part);
  const format = amountFormat(say);

  if (!isTyped) {
    return (
      <div className={lineBox}>
        <span className={numberCell}>{at}</span>
        <span className={cell}>{formatCode?.(line.code, false) ?? line.code}</span>
        <NameCell>{line.name}</NameCell>
        <span className={cn(cell, "gap-2")}>
          <span data-tip className="min-w-0 truncate text-strong">
            {line.text || line.subject}
          </span>
          <RecordMark mark={line.mark} />
        </span>
        {(["debit", "credit"] as const).map((side) => (
          <span
            key={side}
            className={cn(
              cell,
              side === "debit" ? sides : "group-data-wide/ledger:border-r-0",
              "justify-end font-medium text-strong tabular",
            )}
          >
            {line[side] === null ? (
              ""
            ) : (
              <Amount side={labels[side]}>{formatAmount(line[side], format)}</Amount>
            )}
          </span>
        ))}
      </div>
    );
  }

  const amount = (side: LedgerSide) => (
    <span
      className={cn(
        "relative min-w-0 bg-(--table-entry-bg) group-data-wide/ledger:border-r",
        rule,
        side === "debit" ? sides : "group-data-wide/ledger:border-r-0",
      )}
    >
      <AmountCell
        side={side}
        label={name(labels[side])}
        value={line[side]}
        // A line has one amount, so the side of the other one proposes nothing.
        proposal={line.debit === null && line.credit === null && gap?.side === side ? gap.amount : null}
        missing={gap?.side === side ? gap.amount : null}
        error={error?.[side]}
        format={format}
        onChange={(value) =>
          sheet.change(line.id, {
            [side]: value,
            ...(value === null ? {} : { [side === "debit" ? "credit" : "debit"]: null }),
          })
        }
        onNext={(taken) => sheet.next(line.id, side, taken === null ? undefined : { [side]: taken })}
        onMove={(by) => sheet.move(line.id, side, by)}
      />
    </span>
  );

  return (
    <div
      ref={row}
      data-line={line.id}
      className={cn(lineBox, "group/line focus-within:bg-(--surface-selected)")}
    >
      <span
        className={cn(numberCell, "group-focus-within/line:font-medium group-focus-within/line:text-strong")}
      >
        {isBlank ? (
          <PlusIcon aria-hidden className="size-3.5" />
        ) : (
          <ActionMenu
            title={say("{0}. satır", at)}
            align="start"
            onCloseAutoFocus={(event) => {
              if (!hasChosen.current) return;
              hasChosen.current = false;
              event.preventDefault();
              sheet.resume();
            }}
            entries={[
              {
                label: say("Üstüne satır ekle"),
                icon: ListPlusIcon,
                shortcut: "Ctrl Ins",
                onSelect: choose(sheet.insertAbove),
              },
              {
                label: say("Satırı sil"),
                icon: Trash2Icon,
                variant: "destructive",
                shortcut: "Ctrl Del",
                onSelect: choose(sheet.remove),
              },
            ]}
          >
            {/* The keyboard has Ctrl+Insert and Ctrl+Delete, so Tab leads from amount to code without a stop here. */}
            <button
              type="button"
              tabIndex={-1}
              aria-label={say("{0}. satırın işlemleri", at)}
              className="grid size-full cursor-pointer place-items-center outline-none hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow-inset) data-[state=open]:bg-(--surface-hover)"
            >
              {at}
            </button>
          </ActionMenu>
        )}
      </span>
      <span
        className={cn(
          "relative min-w-0 group-data-wide/ledger:border-r",
          rule,
          isIdle && "group-data-wide/ledger:col-span-3",
        )}
      >
        <CodeCell
          line={line}
          row={row}
          label={name(labels.code)}
          placeholder={isBlank ? labels.empty : ""}
          error={error?.code}
          onIdleChange={setWaiting}
          sheet={sheet}
          formatCode={formatCode}
          groupIcon={groupIcon}
        />
      </span>
      {isIdle ? null : (
        <>
          <NameCell>{line.name}</NameCell>
          <span className={cn("relative flex min-w-0 items-center group-data-wide/ledger:border-r", rule)}>
            <TextCell
              label={name(labels.text)}
              value={line.text}
              // What the record says by itself stands there until somebody writes something else.
              placeholder={line.subject}
              error={error?.text}
              onChange={(text) => sheet.change(line.id, { text })}
              onNext={() => sheet.next(line.id, "text")}
              onMove={(by) => sheet.move(line.id, "text", by)}
            />
            <RecordMark mark={line.mark} className="pr-3" />
          </span>
        </>
      )}
      {amount("debit")}
      {amount("credit")}
    </div>
  );
});

/** An amount that is only read, whose column a screen reader hears before it. */
const Amount = ({ side, children }: { side: string; children: string }) => (
  <>
    <span className="sr-only">{side} </span>
    {children}
  </>
);

function NameCell({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
  return (
    <span className={cell}>
      <span data-tip className={cn("min-w-0 truncate", !quiet && "text-foreground")}>
        {children}
      </span>
    </span>
  );
}

/** The message of a cell, which its field names and its tooltip shows. */
function CellMessage({ id, message }: { id: string; message: string | undefined }) {
  return message ? (
    <span id={id} role="alert" className="sr-only">
      {message}
    </span>
  ) : null;
}

const leadsAway = (event: KeyboardEvent<HTMLInputElement>, onMove: (by: 1 | -1) => void) => {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  onMove(event.key === "ArrowDown" ? 1 : -1);
};

/** What tells the record of a code apart, at the end of its cell. */
function RecordMark({ mark, className }: { mark: string | undefined; className?: string }) {
  return mark ? (
    <span className={cn("ml-auto shrink-0 text-muted-foreground text-xs tabular", className)}>{mark}</span>
  ) : null;
}

function TextCell({
  label,
  value,
  placeholder,
  error,
  onChange,
  onNext,
  onMove,
}: {
  label: string;
  value: string;
  placeholder: string | undefined;
  error: string | undefined;
  onChange: (value: string) => void;
  onNext: () => void;
  onMove: (by: 1 | -1) => void;
}) {
  const about = useId();
  return (
    <>
      <input
        type="text"
        data-cell="text"
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? about : undefined}
        title={error}
        autoComplete="off"
        enterKeyHint="next"
        value={value}
        placeholder={error ?? placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onNext();
          } else leadsAway(event, onMove);
        }}
        className={cn(typedCell, "flex-1")}
      />
      <CellMessage id={about} message={error} />
    </>
  );
}

/** The amount of one side. It is grouped while somebody types, "=" writes what the side lacks, and Enter takes what stands there pale. */
function AmountCell({
  side,
  label,
  value,
  proposal,
  missing,
  error,
  format,
  onChange,
  onNext,
  onMove,
}: {
  side: LedgerSide;
  label: string;
  value: number | null;
  /** What would make both sides equal, in an empty line. */
  proposal: number | null;
  missing: number | null;
  error: string | undefined;
  format: AmountFormat;
  onChange: (value: number | null) => void;
  /** Leads on, with the proposal that Enter has just taken. */
  onNext: (taken: number | null) => void;
  onMove: (by: 1 | -1) => void;
}) {
  const about = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value === null ? "" : formatAmount(value, format));

  const change = (event: ChangeEvent<HTMLInputElement>) => {
    const field = event.target;
    const { inputType, data } = event.nativeEvent as InputEvent;
    if (data === "=") {
      if (missing !== null) {
        setText(null);
        onChange(missing);
      }
      return;
    }
    const edit = maskAmount(field.value, field.selectionStart ?? field.value.length, format, {
      previous: shown,
      inputType,
      data,
    });
    field.value = edit.text;
    field.setSelectionRange(edit.caret, edit.caret);
    setText(edit.text);
    onChange(edit.value === 0 ? null : edit.value);
  };

  return (
    <>
      <input
        ref={input}
        type="text"
        inputMode="decimal"
        data-cell={side}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? about : undefined}
        title={error}
        autoComplete="off"
        enterKeyHint="next"
        value={shown}
        placeholder={proposal === null ? error : formatAmount(proposal, format)}
        onChange={change}
        onFocus={(event) => event.currentTarget.select()}
        onBlur={() => setText(null)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            const taken = value === null ? proposal : null;
            if (taken !== null) onChange(taken);
            setText(null);
            onNext(taken);
          } else leadsAway(event, onMove);
        }}
        className={cn(typedCell, "text-right font-medium tabular placeholder:font-normal")}
      />
      <CellMessage id={about} message={error} />
    </>
  );
}

/** A found code with the group in which it stands. */
type FoundChoice = { group: LedgerChoiceGroup; choice: LedgerChoice };

const flat = (found: LedgerChoices): FoundChoice[] =>
  found.groups.flatMap((group) => group.choices.map((choice) => ({ group, choice })));

/** Looks for what somebody types, a moment after they stop. What was found before stays until then, so the list does not flicker. */
function useLedgerSearch(search: LedgerSearch | undefined, typed: string | null) {
  const [found, setFound] = useState<{ text: string; choices: LedgerChoices } | null>(null);
  const [hasFailed, setFailed] = useState(false);
  const ask = useEffectEvent((text: string, signal: AbortSignal) => search?.(text, signal));
  const text = typed?.trim() ?? "";
  useEffect(() => {
    setFailed(false);
    if (!text) {
      setFound(null);
      return;
    }
    const control = new AbortController();
    const timer = setTimeout(() => {
      Promise.resolve(ask(text, control.signal)).then(
        (choices) => {
          if (!control.signal.aborted && choices) setFound({ text, choices });
        },
        () => {
          if (!control.signal.aborted) setFailed(true);
        },
      );
    }, 120);
    return () => {
      clearTimeout(timer);
      control.abort();
    };
  }, [text]);
  return { found, hasFailed, isWaiting: text !== "" && found?.text !== text && !hasFailed };
}

/** Finds the code of a line: a list opens below it, in the columns of the sheet, and Enter takes the one that is marked. */
function CodeCell({
  line,
  row,
  label,
  placeholder,
  error,
  onIdleChange,
  sheet,
  formatCode,
  groupIcon,
}: Drawing & {
  line: LedgerLine;
  row: RefObject<HTMLDivElement | null>;
  label: string;
  placeholder: string;
  error: string | undefined;
  /** Whether nobody is in the cell and nothing stands in it, so an empty line can say over its whole width what to type. */
  onIdleChange: (isIdle: boolean) => void;
  sheet: Sheet;
}) {
  const say = useKitWords();
  const about = useId();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [isOpen, setOpen] = useState(false);
  const [isFocused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const { found, hasFailed, isWaiting } = useLedgerSearch(sheet.search, typed);
  const choices = found ? flat(found.choices) : [];
  /** Whether the list answers what stands in the field now, and not what stood there a letter ago. */
  const isAnswered = found !== null && found.text === typed?.trim();
  /** Somebody went on before the answer was there: Enter and Tab take the first code then, and whoever only leaves a sure one. */
  const waits = useRef<"enter" | "tab" | "leave" | null>(null);

  const take = ({ choice }: FoundChoice, goes: boolean) => {
    waits.current = null;
    setTyped(null);
    setOpen(false);
    const { code, name, subject, mark } = choice;
    sheet.change(line.id, { code, name, subject, mark });
    if (goes) sheet.focus(line.id, "text");
  };
  /** The line has no account any more: nobody may save one that its field does not show. */
  const empty = () => {
    if (line.code) sheet.change(line.id, { code: "", name: "", subject: undefined, mark: undefined });
  };
  /** The code that somebody typed whole, or the only one that was found. */
  const sure = (text: string) =>
    choices.find(({ choice }) => isWholeCode(text, choice.code)) ??
    (choices.length === 1 ? choices[0] : undefined);
  // The marked row begins at the first one, or at the code that somebody typed whole.
  const arrived = useEffectEvent(() => {
    const goal = waits.current;
    if (hasFailed) {
      waits.current = null;
      if (goal === "tab" || goal === "leave") empty();
    }
    if (!found || hasFailed) return;
    const first = Math.max(
      0,
      choices.findIndex(({ choice }) => isWholeCode(found.text, choice.code)),
    );
    setActive(first);
    waits.current = null;
    if (!goal) return;
    const one = goal === "leave" ? sure(found.text) : choices[first];
    if (one) take(one, goal === "enter");
    else if (goal !== "enter") empty();
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: an answer that arrives moves the mark.
  useEffect(() => arrived(), [found, hasFailed]);

  const clear = () => {
    setTyped(null);
    setOpen(false);
    empty();
  };
  const press = (event: KeyboardEvent<HTMLInputElement>) => {
    const isList = isOpen && choices.length > 0;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!isList) return leadsAway(event, (by) => sheet.move(line.id, "code", by));
      event.preventDefault();
      const by = event.key === "ArrowDown" ? 1 : -1;
      setActive((active + by + choices.length) % choices.length);
    } else if (event.key === "Enter" || (event.key === "Tab" && !event.shiftKey)) {
      const goes = event.key === "Enter";
      if (goes) event.preventDefault();
      if (typed === null) {
        if (goes) sheet.next(line.id, "code");
      } else if (!typed.trim()) clear();
      else if (isWaiting) waits.current = goes ? "enter" : "tab";
      else {
        const one = isAnswered ? choices[active] : undefined;
        if (one) take(one, goes);
      }
    } else if (event.key === "Escape" && typed !== null) {
      event.stopPropagation();
      event.preventDefault();
      waits.current = null;
      setTyped(null);
      setOpen(false);
      requestAnimationFrame(() => input.current?.select());
    }
  };
  const leave = () => {
    setFocused(false);
    setOpen(false);
    onIdleChange(!typed?.trim());
    if (typed === null) return;
    if (!typed.trim()) return clear();
    // Whoever pressed Enter or Tab wanted the first one, and the focus stays where they went since.
    if (isWaiting) waits.current = waits.current === null ? "leave" : "tab";
    else {
      const one = isAnswered ? sure(typed) : undefined;
      if (one) take(one, false);
      else empty();
    }
  };

  const isLost = typed !== null && !isFocused;
  const message = error ?? (isLost ? say("Listeden bir hesap seçin.") : undefined);
  const isShown = isOpen && isFocused && (found !== null || hasFailed);
  const hasList = isShown && choices.length > 0;
  const answer = isShown ? saidOf(found?.choices, hasFailed, say) : undefined;
  return (
    <>
      <input
        ref={input}
        type="text"
        role="combobox"
        data-cell="code"
        aria-label={label}
        aria-expanded={hasList}
        aria-controls={hasList ? listId : undefined}
        aria-activedescendant={hasList && choices[active] ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? about : undefined}
        title={message}
        autoComplete="off"
        enterKeyHint="next"
        spellCheck={false}
        value={typed ?? line.code}
        placeholder={message ?? (isFocused && placeholder ? say("Kod ya da ad") : placeholder)}
        onChange={(event) => {
          waits.current = null;
          setTyped(event.target.value);
          setOpen(event.target.value.trim() !== "");
        }}
        onFocus={(event) => {
          setFocused(true);
          onIdleChange(false);
          if (typed === null) event.currentTarget.select();
          else setOpen(true);
        }}
        onBlur={leave}
        onKeyDown={press}
        className={cn(
          typedCell,
          "font-medium tabular",
          formatCode && typed === null && !isFocused && "text-transparent",
        )}
      />
      {formatCode && typed === null && !isFocused && line.code ? (
        <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center px-3">
          {formatCode(line.code, false)}
        </span>
      ) : null}
      {isWaiting && isFocused ? (
        <Spinner
          label={null}
          className="pointer-events-none absolute inset-y-0 right-2 my-auto size-3.5 text-muted-foreground"
        />
      ) : null}
      <CellMessage id={about} message={message} />
      {/* It stands there before it says something, or a screen reader would not hear it. */}
      {isFocused ? (
        <span role="status" className="sr-only">
          {answer}
        </span>
      ) : null}
      <ChoiceList
        id={listId}
        isOpen={isShown}
        onClose={() => setOpen(false)}
        row={row}
        found={found?.choices ?? { groups: [] }}
        answer={answer}
        active={active}
        onPick={(one) => take(one, true)}
        formatCode={formatCode}
        groupIcon={groupIcon}
      />
    </>
  );
}

/** What is to be said about an answer beside its codes: that there are none, more than these, or that it did not come. */
function saidOf(found: LedgerChoices | undefined, hasFailed: boolean, say: KitSay): string | undefined {
  if (hasFailed) return say("Hesaplar getirilemedi. Yeniden yazın.");
  if (!found?.groups.length) return say("Böyle bir hesap yok.");
  return found.hasMore ? say("Daha çok hesap var. Aramayı daraltın.") : undefined;
}

/** The found codes below their line, in the same columns. */
function ChoiceList({
  id,
  isOpen,
  onClose,
  row,
  found,
  answer,
  active,
  onPick,
  formatCode,
  groupIcon,
}: Drawing & {
  id: string;
  isOpen: boolean;
  onClose: () => void;
  row: RefObject<HTMLDivElement | null>;
  found: LedgerChoices;
  /** What is said below the codes, or instead of them. */
  answer: string | undefined;
  active: number;
  onPick: (one: FoundChoice) => void;
}) {
  const say = useKitWords();
  const container = usePortalContainer();
  const list = useRef<HTMLDivElement>(null);
  const money = (amount: number) => formatAmount(amount, amountFormat(say));
  // The list stands below the first four columns of its line, as wide as each of them is now.
  const [widths, setWidths] = useState<number[]>([]);
  useLayoutEffect(() => {
    if (!isOpen || !row.current) return;
    setWidths(Array.from(row.current.children, (one) => one.getBoundingClientRect().width).slice(0, 4));
  }, [isOpen, row]);
  const anchor = useMemo(
    () => ({
      current: {
        get contextElement() {
          return row.current ?? undefined;
        },
        getBoundingClientRect: () => {
          const line = row.current?.getBoundingClientRect() ?? new DOMRect();
          const width = Array.from(row.current?.children ?? [])
            .slice(0, 4)
            .reduce((sum, one) => sum + one.getBoundingClientRect().width, 0);
          return new DOMRect(line.left, line.top, width, line.height);
        },
      },
    }),
    [row],
  );
  useLayoutEffect(() => {
    list.current?.querySelector(`[id="${id}-${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [id, active]);

  let place = -1;
  const isEmpty = found.groups.length === 0;
  return (
    <PopoverPrimitive.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <PopoverPrimitive.Anchor virtualRef={anchor as unknown as RefObject<HTMLElement>} />
      <PopoverPrimitive.Portal container={container}>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={0}
          collisionPadding={8}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (row.current?.contains(event.target as Node)) event.preventDefault();
          }}
          className="z-50 w-(--radix-popover-trigger-width) overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-(--shadow-lg) outline-none data-[side=bottom]:rounded-t-none data-[side=top]:rounded-b-none"
        >
          {/* biome-ignore lint/a11y/noStaticElementInteractions: a press only leaves the focus in the field, which has the keys. */}
          <div
            ref={list}
            className="relative max-h-[min(24rem,var(--radix-popover-content-available-height))] overflow-y-auto overscroll-contain"
            style={
              {
                "--choice-columns": widths.length ? columnsOf(widths) : "2.5rem 10rem 1fr 1fr",
              } as CSSProperties
            }
            // The field keeps the focus while the pointer chooses.
            onMouseDown={(event) => event.preventDefault()}
          >
            {isEmpty ? null : (
              <div
                id={id}
                role="listbox"
                tabIndex={-1}
                aria-label={say("Bulunan hesaplar")}
                className="outline-none"
              >
                {found.groups.map((group) => {
                  const Icon = groupIcon?.(group);
                  return (
                    // biome-ignore lint/a11y/useSemanticElements: a group of options.
                    <div key={group.code} role="group" aria-label={`${group.code} ${group.name}`}>
                      <div
                        className={cn(
                          "grid h-[2.125rem] grid-cols-(--choice-columns) items-center border-t bg-(--table-header-bg) text-sm [[role=group]:first-child>&]:border-t-0",
                          rule,
                        )}
                      >
                        <span className="grid place-items-center">
                          {Icon ? <Icon aria-hidden className="size-4 text-(--text-brand)" /> : null}
                        </span>
                        <span className="truncate px-3 text-muted-foreground">
                          {formatCode?.(group.code, true) ?? group.code}
                        </span>
                        <span
                          data-tip
                          className="col-span-2 flex min-w-0 items-center justify-between gap-3 px-3"
                        >
                          <span className="truncate font-medium text-foreground">{group.name}</span>
                          {group.amount === undefined ? null : (
                            <span className="shrink-0 text-muted-foreground tabular">
                              {money(group.amount)}
                            </span>
                          )}
                        </span>
                      </div>
                      {group.choices.map((choice) => {
                        place += 1;
                        const at = place;
                        return (
                          // biome-ignore lint/a11y/useFocusableInteractive lint/a11y/useKeyWithClickEvents: the field above has the focus and the keys.
                          <div
                            key={choice.code}
                            id={`${id}-${at}`}
                            role="option"
                            aria-selected={at === active}
                            onClick={() => onPick({ group, choice })}
                            className={cn(
                              "grid h-[2.125rem] cursor-pointer grid-cols-(--choice-columns) items-center border-t text-sm hover:bg-(--surface-hover)",
                              "aria-selected:bg-(--surface-selected) aria-selected:shadow-[inset_2px_0_0_var(--border-brand)]",
                              rule,
                            )}
                          >
                            <span />
                            <span className="truncate px-3">
                              {formatCode?.(choice.code, false) ?? choice.code}
                            </span>
                            <span data-tip className="truncate px-3 text-strong">
                              {choice.name}
                            </span>
                            <span className="flex min-w-0 items-center justify-between gap-2 px-3 tabular">
                              <span className="truncate text-muted-foreground text-xs">{choice.detail}</span>
                              {choice.amount === undefined ? null : (
                                <span className="shrink-0 text-strong">{money(choice.amount)}</span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
            {answer ? (
              <p
                // The field says it to a screen reader.
                aria-hidden
                className={cn(
                  "flex min-h-[2.125rem] items-center gap-2 px-3 text-muted-foreground text-sm",
                  !isEmpty && "border-t",
                  rule,
                )}
              >
                <SearchIcon className="size-4 shrink-0" />
                {answer}
              </p>
            ) : null}
          </div>
          <OverflowTip box={list} item="[data-tip]" />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

const columnsOf = (widths: readonly number[]) =>
  widths.map((width, at) => (at === widths.length - 1 ? "minmax(0, 1fr)" : `${width}px`)).join(" ");

/** The heading of the lines that follow from the others: many of them are one closed line with their sums. */
function AddedHead({
  label,
  count,
  isOpen,
  canClose,
  action,
  onToggle,
  sums,
  money,
}: {
  label: string;
  count: number;
  isOpen: boolean;
  canClose: boolean;
  action: ReactNode;
  onToggle: () => void;
  sums: Record<LedgerSide, number>;
  money: (amount: number) => string;
}) {
  const text = canClose ? `${label} (${count})` : label;
  const amounts = (
    <>
      <span className={cn(cell, sides, "justify-end tabular group-data-narrow/ledger:hidden")}>
        {isOpen ? "" : money(sums.debit)}
      </span>
      <span
        className={cn(
          cell,
          "justify-end tabular group-data-narrow/ledger:hidden group-data-wide/ledger:border-r-0",
        )}
      >
        {isOpen ? "" : money(sums.credit)}
      </span>
    </>
  );
  const box = cn(
    columns,
    "relative w-full border-b bg-(--table-header-bg) text-left text-(--table-head-fg) group-data-narrow/ledger:flex group-data-narrow/ledger:items-center group-data-narrow/ledger:px-4",
    rule,
  );
  const middle = "flex min-w-0 items-center group-data-wide/ledger:col-span-3 group-data-wide/ledger:px-3";
  return canClose ? (
    <div className={cn(box, "h-11 text-sm group-data-wide/ledger:h-9")}>
      <span className="grid place-items-center group-data-narrow/ledger:hidden">
        <ChevronRightIcon
          aria-hidden
          className={cn("size-4 transition-transform duration-(--duration-fast)", isOpen && "rotate-90")}
        />
      </span>
      <span className={cn(middle, "gap-3")}>
        {/* The whole heading opens the lines, and the button beside it keeps its own press. */}
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={onToggle}
          className="min-w-0 cursor-pointer truncate text-left outline-none after:absolute after:inset-0 hover:text-foreground focus-visible:after:shadow-(--focus-shadow-inset)"
        >
          {text}
        </button>
        {action ? <span className="relative z-1 ml-auto shrink-0">{action}</span> : null}
      </span>
      {amounts}
    </div>
  ) : (
    <div className={cn(box, "h-8 text-xs")}>
      <span className="group-data-narrow/ledger:hidden" />
      <span className={cn(middle, "gap-3")}>
        <span className="truncate">{text}</span>
        {action ? <span className="ml-auto shrink-0">{action}</span> : null}
      </span>
      <span className={cn("group-data-narrow/ledger:hidden group-data-wide/ledger:col-span-2", sides)} />
    </div>
  );
}

function AddedLine({
  line,
  at,
  formatCode,
  money,
}: {
  line: LedgerLine;
  at: number;
  formatCode: LedgerSheetProps["formatCode"];
  money: (amount: number) => string;
}) {
  const labels = useContext(LedgerWords) as LedgerLabels;
  return (
    <div
      className={cn(
        columns,
        "border-b bg-(--table-header-bg) text-muted-foreground text-sm group-data-wide/ledger:h-9",
        rule,
      )}
    >
      <span className={numberCell}>{at}</span>
      <span className={cell}>{formatCode?.(line.code, true) ?? line.code}</span>
      <NameCell quiet>{line.name}</NameCell>
      <span className={cell}>
        <span data-tip className="min-w-0 truncate">
          {line.text || line.subject}
        </span>
        <RecordMark mark={line.mark} />
      </span>
      {(["debit", "credit"] as const).map((side) => (
        <span
          key={side}
          className={cn(
            cell,
            side === "debit" ? sides : "group-data-wide/ledger:border-r-0",
            "justify-end tabular",
          )}
        >
          {line[side] === null ? "" : <Amount side={labels[side]}>{money(line[side])}</Amount>}
        </span>
      ))}
    </div>
  );
}

const phoneRow = cn("grid w-full gap-1 border-b px-4 py-2.5 text-left text-sm", rule);

/** The same lines on a phone: a block for each, and a sheet of its own in which somebody writes one. */
function PhoneLines({
  caption,
  lines,
  places,
  isTyped,
  canAdd,
  errors,
  added,
  addedHead,
  showsAdded,
  openId,
  onOpenChange,
  blank,
  sheet,
  gap,
  formatCode,
  money,
}: {
  caption: string;
  /** The lines in sight, which a search may have chosen. */
  lines: readonly LedgerLine[];
  /** The number of each line. */
  places: ReadonlyMap<string, number>;
  isTyped: boolean;
  canAdd: boolean;
  errors: LedgerErrors | undefined;
  added: readonly Follower[];
  addedHead: ReactNode;
  showsAdded: boolean;
  openId: string | null;
  onOpenChange: (id: string | null) => void;
  blank: LedgerLine;
  sheet: Sheet;
  gap: LedgerGap;
  formatCode: LedgerSheetProps["formatCode"];
  money: (amount: number) => string;
}) {
  const say = useKitWords();
  const labels = useContext(LedgerWords) as LedgerLabels;
  const [most, setMost] = useState(phoneStep);
  const block = (line: LedgerLine, own: boolean) => {
    const side: LedgerSide = line.credit === null ? "debit" : "credit";
    const amount = line[side];
    const message = Object.values(errors?.[line.id] ?? {})[0];
    return (
      <>
        <span className="flex min-w-0 items-baseline gap-3">
          <span className="min-w-0 truncate">
            {line.code ? (formatCode?.(line.code, false) ?? line.code) : say("Hesap seçilmedi")}
          </span>
          <span className={cn("ml-auto shrink-0 tabular", own && "font-medium text-strong")}>
            {amount === null ? "" : money(amount)}{" "}
            <span className="font-normal text-muted-foreground text-xs">
              {amount === null ? "" : labels[side].toLocaleLowerCase("tr")}
            </span>
          </span>
        </span>
        <span className={cn("truncate", own && "text-foreground")}>{line.name}</span>
        {line.text || line.subject ? (
          <span className="truncate text-muted-foreground text-xs">
            {[line.text || line.subject, line.mark].filter(Boolean).join(" ")}
          </span>
        ) : null}
        {message ? (
          <span role="alert" className="text-destructive text-xs">
            {message}
          </span>
        ) : null}
      </>
    );
  };
  const open =
    openId === null ? undefined : ([...lines, blank].find((line) => line.id === openId) ?? undefined);
  return (
    <div>
      <ul aria-label={caption}>
        {lines.slice(0, most).map((line) => (
          <li key={line.id}>
            {isTyped ? (
              <button
                type="button"
                onClick={() => onOpenChange(line.id)}
                className={cn(
                  phoneRow,
                  "outline-none focus-visible:shadow-(--focus-shadow-inset) active:bg-(--surface-hover)",
                )}
              >
                <span className="sr-only">{say("{0}. satırı düzenle", places.get(line.id) ?? 0)}</span>
                {block(line, true)}
              </button>
            ) : (
              <div className={phoneRow}>{block(line, true)}</div>
            )}
          </li>
        ))}
      </ul>
      {lines.length > most ? (
        <Button
          variant="ghost"
          className={cn("h-11 w-full rounded-none border-x-0 border-t-0", rule)}
          onClick={() => setMost(most + phoneStep)}
        >
          {say("{0} satır daha", lines.length - most)}
        </Button>
      ) : null}
      {isTyped && canAdd ? (
        <Button
          variant="ghost"
          className={cn(
            "h-12 w-full justify-start rounded-none border-x-0 border-t-0 px-4 text-(--text-brand)",
            rule,
          )}
          onClick={() => {
            // The new line stands at the end, which a long voucher has not shown yet.
            setMost(Math.max(most, lines.length + 1));
            onOpenChange(blank.id);
          }}
        >
          <PlusIcon aria-hidden />
          {say("Satır ekle")}
        </Button>
      ) : null}
      {added.length > 0 ? (
        <>
          {addedHead}
          {showsAdded ? (
            <ul aria-label={labels.added}>
              {added.map(({ line }) => (
                <li key={line.id} className={cn(phoneRow, "bg-(--table-header-bg) text-muted-foreground")}>
                  {block(line, false)}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
      {isTyped && open ? (
        <PhoneLineSheet
          key={open.id}
          line={open}
          title={open.id === blank.id ? say("Yeni satır") : say("{0}. satır", places.get(open.id) ?? 0)}
          isNew={open.id === blank.id}
          gap={gap}
          sheet={sheet}
          formatCode={formatCode}
          onClose={() => onOpenChange(null)}
        />
      ) : null}
    </div>
  );
}

/** One line in a sheet of its own: its code with the search, what it is about, its side, and its amount. */
function PhoneLineSheet({
  line,
  title,
  isNew,
  gap,
  sheet,
  formatCode,
  onClose,
}: {
  line: LedgerLine;
  title: string;
  isNew: boolean;
  gap: LedgerGap;
  sheet: Sheet;
  formatCode: LedgerSheetProps["formatCode"];
  onClose: () => void;
}) {
  const say = useKitWords();
  const labels = useContext(LedgerWords) as LedgerLabels;
  const [draft, setDraft] = useState(line);
  const [side, setSide] = useState<LedgerSide>(
    line.credit !== null ? "credit" : line.debit !== null ? "debit" : (gap?.side ?? "debit"),
  );
  const [query, setQuery] = useState<string | null>(line.code ? null : "");
  const { found, hasFailed, isWaiting } = useLedgerSearch(sheet.search, query);
  const proposal = line.debit === null && line.credit === null && gap?.side === side ? gap.amount : null;
  const amount = draft.debit ?? draft.credit;
  const format = amountFormat(say);

  const save = () => {
    sheet.change(line.id, {
      code: draft.code,
      name: draft.name,
      subject: draft.subject,
      mark: draft.mark,
      text: draft.text,
      debit: side === "debit" ? amount : null,
      credit: side === "credit" ? amount : null,
    });
    onClose();
  };
  return (
    <Drawer open onOpenChange={(open) => !open && onClose()}>
      <DrawerContent side="bottom" size="xl" aria-describedby={undefined}>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
        </DrawerHeader>
        <DrawerBody className="flex flex-col gap-4">
          {query === null ? (
            <div className="flex items-start gap-3">
              <div className="grid min-w-0 flex-1 gap-0.5 text-sm">
                <span>{formatCode?.(draft.code, false) ?? draft.code}</span>
                <span className="break-words text-strong">{draft.name}</span>
                {draft.subject ? (
                  <span className="text-muted-foreground text-xs">
                    {draft.subject} {draft.mark}
                  </span>
                ) : null}
              </div>
              <Button variant="outline" onClick={() => setQuery("")}>
                {say("Değiştir")}
              </Button>
            </div>
          ) : (
            <div className="flex min-h-0 flex-col gap-2">
              <SearchInput
                value={query}
                onValueChange={setQuery}
                placeholder={labels.empty}
                aria-label={labels.code}
                autoFocus
              />
              {isWaiting && !found ? (
                <Spinner label={say("Aranıyor…")} className="mx-auto my-4 size-5" />
              ) : null}
              {hasFailed || (found && found.choices.groups.length === 0) ? (
                <p role="status" className="py-3 text-center text-muted-foreground text-sm">
                  {hasFailed ? say("Hesaplar getirilemedi. Yeniden yazın.") : say("Böyle bir hesap yok.")}
                </p>
              ) : null}
              {found?.choices.groups.map((group) => (
                <section key={group.code} aria-label={group.name}>
                  <h3 className="truncate bg-(--table-header-bg) px-3 py-1.5 text-muted-foreground text-xs">
                    {group.name}
                  </h3>
                  <ul>
                    {group.choices.map((choice) => (
                      <li key={choice.code}>
                        <button
                          type="button"
                          onClick={() => {
                            setDraft({
                              ...draft,
                              code: choice.code,
                              name: choice.name,
                              subject: choice.subject,
                              mark: choice.mark,
                            });
                            setQuery(null);
                          }}
                          className={cn(
                            "grid min-h-11 w-full gap-0.5 border-b px-3 py-2 text-left text-sm outline-none focus-visible:shadow-(--focus-shadow-inset) active:bg-(--surface-hover)",
                            rule,
                          )}
                        >
                          <span className="flex min-w-0 items-baseline gap-3">
                            <span className="truncate">
                              {formatCode?.(choice.code, false) ?? choice.code}
                            </span>
                            {choice.amount === undefined ? null : (
                              <span className="ml-auto shrink-0 text-muted-foreground tabular">
                                {formatAmount(choice.amount, format)}
                              </span>
                            )}
                          </span>
                          <span className="break-words text-strong">{choice.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
          {query === null ? (
            <>
              <Field label={labels.text}>
                <Input
                  value={draft.text}
                  onChange={(event) => setDraft({ ...draft, text: event.target.value })}
                />
              </Field>
              <Segmented
                label={`${labels.debit}, ${labels.credit}`}
                value={side}
                onValueChange={setSide}
                options={[
                  { value: "debit", label: labels.debit },
                  { value: "credit", label: labels.credit },
                ]}
              />
              <Field label={say("Tutar")}>
                <CurrencyInput
                  value={amount}
                  onValueChange={(value) => setDraft({ ...draft, debit: value, credit: null })}
                  currencyDisplay="none"
                  placeholder={proposal === null ? undefined : formatAmount(proposal, format)}
                />
              </Field>
              {amount === null && proposal !== null ? (
                <Button
                  variant="outline"
                  onClick={() => setDraft({ ...draft, debit: proposal, credit: null })}
                >
                  {say("Eksik olan {0} yaz", formatAmount(proposal, format))}
                </Button>
              ) : null}
            </>
          ) : null}
        </DrawerBody>
        <DrawerFooter>
          {isNew ? null : (
            <Button
              variant="ghost"
              className="mr-auto text-destructive"
              onClick={() => {
                sheet.remove(line.id);
                onClose();
              }}
            >
              <Trash2Icon aria-hidden />
              {say("Satırı sil")}
            </Button>
          )}
          <Button onClick={save} disabled={!draft.code}>
            {say("Tamam")}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

const fromTo = {
  code: {
    code: "group-data-wide/ledger:col-[1/3]",
    name: "group-data-wide/ledger:col-[1/4]",
    text: "group-data-wide/ledger:col-[1/5]",
  },
  name: {
    code: "group-data-wide/ledger:col-[3/4]",
    name: "group-data-wide/ledger:col-[3/4]",
    text: "group-data-wide/ledger:col-[3/5]",
  },
  text: {
    code: "group-data-wide/ledger:col-[4/5]",
    name: "group-data-wide/ledger:col-[4/5]",
    text: "group-data-wide/ledger:col-[4/5]",
  },
} as const;

/** A field at the top of a sheet: its cell is its frame, so its control shows none of its own. */
export function LedgerField({
  from,
  to = from,
  wide = false,
  className,
  children,
  ...field
}: Omit<ComponentProps<typeof Field>, "span" | "labels" | "grows" | "short"> & {
  /** The column of the lines over which it begins. */
  from: "code" | "name" | "text";
  /** The column over which it ends; the same one by default. */
  to?: "code" | "name" | "text";
  /** On a phone it takes the whole row, and not a half. */
  wide?: boolean;
}) {
  return (
    <Field
      {...field}
      className={cn(
        "relative grid min-w-0 content-start border-b pt-1.5 group-data-wide/ledger:border-r",
        rule,
        fromTo[from][to],
        wide ? "group-data-narrow/ledger:col-span-2" : "group-data-narrow/ledger:odd:border-r",
        bare,
        "[--control-h-md:1.75rem] focus-within:shadow-[inset_0_0_0_2px_var(--border-brand)] data-[invalid]:bg-(--input-bg-invalid)",
        // Small names, as in the heads of the columns; a group has no label of its own, so its name is a text.
        "[&_[data-slot=field-label]]:px-3 [&_[data-slot=field-label]>:first-child]:font-normal [&_[data-slot=field-label]>:first-child]:text-(--table-head-fg) [&_[data-slot=field-label]>:first-child]:text-xs [&_[data-slot=field-label]]:min-h-5",
        // A chip beside the name shows its icon where the cell has no room for its text.
        "[&_[data-slot=field-label]]:[container:field-label/inline-size]",
        "[&_[data-slot=field-message]]:px-3 [&_[data-slot=field-message]]:pb-1.5",
        "[&_[data-slot=field-control]]:grid [&_[data-slot=field-control]]:min-w-0 group-data-wide/ledger:[&_[data-slot=field-control]]:px-px [&_[data-slot=field-control]]:font-medium [&_[data-slot=field-control]]:text-strong",
        "group-data-narrow/ledger:[&_[data-slot=field-control]]:px-1.25 group-data-narrow/ledger:[&_[data-slot=field-label]]:px-4 group-data-narrow/ledger:[&_[data-slot=field-message]]:px-4",
        className,
      )}
    >
      {children}
    </Field>
  );
}

/** The number of the paper beside its fields, with what is still to be known about it. */
export function LedgerNumber({
  label,
  value,
  note,
  action,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  label: ReactNode;
  value: ReactNode;
  note?: ReactNode;
  /** At the other end of the name, such as the article of the law that asks for the number. */
  action?: ReactNode;
}) {
  return (
    <div
      data-slot="ledger-number"
      className={cn(
        "flex h-full min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-3 py-2.5 group-data-narrow/ledger:px-4 group-data-wide/ledger:grid group-data-wide/ledger:content-center group-data-wide/ledger:justify-normal group-data-wide/ledger:gap-0.5 group-data-wide/ledger:py-2 group-data-wide/ledger:text-right",
        className,
      )}
      {...props}
    >
      <span className="flex min-h-5 min-w-0 flex-row-reverse items-center justify-between gap-2 text-xs group-data-narrow/ledger:flex-row">
        <span className="truncate text-(--table-head-fg)">{label}</span>
        {action ? <span className="shrink-0">{action}</span> : null}
      </span>
      <span className="truncate font-semibold text-lg text-strong leading-tight tabular group-data-wide/ledger:text-2xl">
        {value}
      </span>
      {note ? (
        // On a phone it has a line of its own, below the number.
        <span className="min-w-0 text-muted-foreground text-xs group-data-narrow/ledger:basis-full group-data-narrow/ledger:text-right">
          {note}
        </span>
      ) : null}
    </div>
  );
}

/** A sentence over the whole width of a sheet, below its sums: what somebody should look at before they go on. */
export function LedgerNote({
  tone = "warning",
  action,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { tone?: "warning" | "info"; action?: ReactNode }) {
  return (
    <div
      data-slot="ledger-note"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-3 py-2 text-sm group-data-narrow/ledger:px-4",
        rule,
        tone === "warning" ? "bg-(--status-warning-bg) text-(--status-warning-fg)" : "text-muted-foreground",
        className,
      )}
      {...props}
    >
      <CircleAlertIcon aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 basis-48">{children}</span>
      {action}
    </div>
  );
}

// Three places beside the name of a row, or five without one: each ends at a line of the columns.
const places = {
  three: [
    "group-data-wide/ledger:col-[3/4]",
    "group-data-wide/ledger:col-[4/5]",
    cn("group-data-wide/ledger:col-[5/7] group-data-wide/ledger:border-r-0", sides),
  ],
  five: [
    "group-data-wide/ledger:col-[1/3]",
    "group-data-wide/ledger:col-[3/4]",
    "group-data-wide/ledger:col-[4/5]",
    cn("group-data-wide/ledger:col-[5/6]", sides),
    "group-data-wide/ledger:col-[6/7] group-data-wide/ledger:border-r-0",
  ],
} as const;

/**
 * A row at the foot of a sheet: its name and up to three entries beside it, or five entries below a heading. More of them go on
 * in the next row.
 */
export function LedgerRow({
  title,
  layout = "three",
  className,
  children,
  ...props
}: Omit<ComponentProps<"section">, "title"> & { title: string; layout?: "three" | "five" }) {
  const entries = Children.toArray(children);
  const inRow = places[layout];
  const rows = Math.max(1, Math.ceil(entries.length / inRow.length));
  // What the last row leaves empty keeps its lines.
  const empty = rows * inRow.length - entries.length;
  return (
    <section aria-label={title} data-slot="ledger-row" className={cn("border-t", rule, className)} {...props}>
      {layout === "five" ? (
        <div
          className={cn(
            columns,
            "h-8 items-center border-b bg-(--table-header-bg) font-medium text-sm text-strong group-data-narrow/ledger:flex group-data-narrow/ledger:px-4",
            rule,
          )}
        >
          <span className="group-data-wide/ledger:col-span-4 group-data-wide/ledger:px-3">{title}</span>
          <span
            className={cn("h-full group-data-narrow/ledger:hidden group-data-wide/ledger:col-span-2", sides)}
          />
        </div>
      ) : null}
      <div className={cn(columns, "items-stretch group-data-narrow/ledger:pb-1.5")}>
        {layout === "three" ? (
          <div
            className={cn(
              "flex items-center px-3 font-medium text-sm text-strong group-data-narrow/ledger:px-4 group-data-narrow/ledger:pt-3 group-data-narrow/ledger:pb-1 group-data-wide/ledger:col-[1/3] group-data-wide/ledger:border-r group-data-wide/ledger:bg-(--table-header-bg)",
              rule,
            )}
            style={{ gridRow: `1 / span ${rows}` }}
          >
            {title}
          </div>
        ) : null}
        {entries.map((entry, at) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: the place is what the key says.
            key={at}
            className={cn(
              "min-w-0 group-data-wide/ledger:border-r",
              rule,
              inRow[at % inRow.length],
              at >= inRow.length && "group-data-wide/ledger:border-t",
            )}
          >
            {entry}
          </div>
        ))}
        {Array.from({ length: empty }, (_, at) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: an empty place.
            key={`empty-${at}`}
            aria-hidden
            className={cn(
              "group-data-narrow/ledger:hidden group-data-wide/ledger:border-r",
              rule,
              inRow[(entries.length + at) % inRow.length],
              entries.length + at >= inRow.length && "group-data-wide/ledger:border-t",
            )}
          />
        ))}
      </div>
    </section>
  );
}

/** One entry of a `LedgerRow`: a small name, and what it says. */
export function LedgerEntry({
  label,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { label: ReactNode }) {
  return (
    <div
      data-slot="ledger-entry"
      className={cn(
        "grid h-full min-w-0 content-center gap-0.5 px-3 py-1.5 group-data-narrow/ledger:px-4 group-data-narrow/ledger:py-2",
        className,
      )}
      {...props}
    >
      <span className="truncate text-muted-foreground text-xs">{label}</span>
      <div className="min-w-0 text-sm text-strong">{children}</div>
    </div>
  );
}
