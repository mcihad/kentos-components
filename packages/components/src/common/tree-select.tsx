import { ChevronsUpDownIcon } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { SearchInput } from "./input-group";
import { PickerField } from "./picker-field";
import { Spinner } from "./spinner";
import { findInTree, type TreeNode, TreeView, treePath } from "./tree-view";

/*
 * A field whose choices stand in a tree: a unit of the organisation, an
 * account of the chart of accounts, a code of the filing plan. A dropdown
 * with a search and the tree on desktop, a bottom sheet on phones. A flat
 * list is a `Combobox`; to tick several items, `TreeView` with `checkable`.
 *
 *   <TreeSelect
 *     nodes={accounts}
 *     value={account}
 *     onValueChange={setAccount}
 *     leavesOnly
 *     placeholder="Hesap seçin"
 *     searchPlaceholder="Hesap adı ya da kodu"
 *   />
 */

/** Props of `TreeSelect`. */
export type TreeSelectProps = {
  /** The tree, as `TreeView` takes it; a `code` shows beside the name, in the field too. */
  nodes: TreeNode[];
  /** The id of the chosen item. */
  value: string | null;
  onValueChange: (value: string | null, node: TreeNode | null) => void;
  /** Only items with nothing below them can be chosen; a press on the others opens them. */
  leavesOnly?: boolean;
  /** What the field shows while the chosen item is not in `nodes` (not loaded yet, or closed since). */
  valueText?: string;
  placeholder?: string;
  /** Title of the phone sheet and name of the tree; the placeholder by default. */
  title?: string;
  /** Search box above the tree (default true). */
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: ReactNode;
  loading?: boolean;
  /** Branches that stand open at first; the way to the chosen item always does. */
  defaultExpanded?: string[];
  /** Hears which branches are open, to load what is below them (`hasChildren`). */
  onExpandedChange?: (expanded: string[]) => void;
  /** Shows an × that empties the field. */
  clearable?: boolean;
  clearLabel?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
};

const textOf = (node: TreeNode) => node.text ?? (typeof node.label === "string" ? node.label : node.id);
const isBranch = (node: TreeNode) => !!node.children?.length || !!node.hasChildren;
const countNodes = (nodes: readonly TreeNode[]): number =>
  nodes.reduce((sum, node) => sum + 1 + countNodes(node.children ?? []), 0);
const leavesOf = (node: TreeNode): TreeNode[] =>
  isBranch(node) ? (node.children ?? []).flatMap(leavesOf) : [node];

/** The items that Enter in the search box can mean: with one it is chosen, with more the first gets the focus. */
export function treeChoices(nodes: TreeNode[], query: string, leavesOnly = false): TreeNode[] {
  const found = findInTree(nodes, query);
  return (leavesOnly ? found.flatMap(leavesOf) : found).filter((node) => !node.disabled);
}

/** Chooses one item of a tree in a form field. */
export function TreeSelect({
  nodes,
  value,
  onValueChange,
  leavesOnly = false,
  valueText,
  placeholder: ownPlaceholder,
  title,
  searchable = true,
  searchPlaceholder: ownSearchPlaceholder,
  emptyText: ownEmptyText,
  loading = false,
  defaultExpanded = [],
  onExpandedChange,
  clearable = false,
  clearLabel: ownClearLabel,
  disabled,
  id,
  className,
  mobile,
  ...aria
}: TreeSelectProps) {
  const say = useKitWords();
  const placeholder = ownPlaceholder ?? say("Seçin");
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const sheet = useIsMobile(mobile);
  const path = useMemo(() => (value === null ? [] : treePath(nodes, value)), [nodes, value]);
  const chosen = path.at(-1);
  const Icon = chosen?.icon;

  // The field opens on its choice, whatever was closed before, and also when the items come after it has opened. Once:
  // a branch that somebody closes stays closed.
  const [shownWay, setShownWay] = useState("");
  const way = open ? path.slice(0, -1).map((node) => node.id) : [];
  if (way.join("\n") !== shownWay) {
    setShownWay(way.join("\n"));
    if (way.some((one) => !expanded.includes(one))) setExpanded([...new Set([...expanded, ...way])]);
  }
  const told = useRef(expanded);
  useEffect(() => {
    if (told.current === expanded) return;
    told.current = expanded;
    onExpandedChange?.(expanded);
  }, [expanded, onExpandedChange]);
  const pick = (node: TreeNode) => {
    onValueChange(node.id, node);
    setOpen(false);
  };

  return (
    <PickerField
      slot="tree-select"
      open={open}
      onOpenChange={setOpen}
      text={chosen ? textOf(chosen) : value === null ? null : (valueText ?? value)}
      placeholder={placeholder}
      leading={Icon ? <Icon className="size-4 shrink-0 text-muted-foreground" /> : undefined}
      trailing={
        <>
          {chosen?.code ? (
            <span className="shrink-0 font-mono text-muted-foreground text-xs">{chosen.code}</span>
          ) : null}
          <ChevronsUpDownIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </>
      }
      // Two items of one name differ by where they stand.
      rootProps={path.length > 1 ? { title: path.map(textOf).join(" › ") } : undefined}
      sheetTitle={title ?? placeholder}
      onClear={clearable && value !== null && !disabled ? () => onValueChange(null, null) : undefined}
      clearLabel={ownClearLabel ?? say("Seçimi temizle")}
      disabled={disabled}
      id={id}
      className={className}
      ariaLabel={aria["aria-label"]}
      ariaInvalid={aria["aria-invalid"]}
      ariaDescribedby={aria["aria-describedby"]}
      sheet={sheet}
      sheetProps={{
        // The tree scrolls under a fixed search box, in a sheet that keeps its height while the search narrows it.
        className: cn(countNodes(nodes) > 6 && "h-[min(80svh,40rem)]"),
        bodyClassName: "overflow-hidden",
      }}
      popoverProps={{
        className: "w-(--radix-popover-trigger-width) min-w-80 max-w-[calc(100vw-1rem)]",
        "aria-label": title ?? placeholder,
      }}
    >
      <TreePanel
        nodes={nodes}
        value={value}
        label={title ?? placeholder}
        leavesOnly={leavesOnly}
        searchable={searchable}
        searchPlaceholder={ownSearchPlaceholder ?? say("Ara")}
        emptyText={ownEmptyText ?? say("Eşleşen seçenek yok.")}
        loading={loading}
        loadingText={say("Yükleniyor…")}
        expanded={expanded}
        onExpandedChange={setExpanded}
        onPick={pick}
        sheet={sheet}
      />
    </PickerField>
  );
}

function TreePanel({
  nodes,
  value,
  label,
  leavesOnly,
  searchable,
  searchPlaceholder,
  emptyText,
  loading,
  loadingText,
  expanded,
  onExpandedChange,
  onPick,
  sheet,
}: {
  nodes: TreeNode[];
  value: string | null;
  label: string;
  leavesOnly: boolean;
  searchable: boolean;
  searchPlaceholder: string;
  emptyText: ReactNode;
  loading: boolean;
  loadingText: string;
  expanded: string[];
  onExpandedChange: (expanded: string[]) => void;
  onPick: (node: TreeNode) => void;
  sheet: boolean;
}) {
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  /** Moves the focus into the tree: to an item, else to the one that has the tab stop. */
  const enter = (id?: string) => {
    const items = Array.from(list.current?.querySelectorAll<HTMLElement>("[role=treeitem]") ?? []);
    (items.find((item) => item.dataset.node === id) ?? items.find((item) => item.tabIndex === 0))?.focus();
  };

  // Opens with the chosen row in the middle. Without a search box the tree takes the keyboard at once.
  const placed = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, as soon as the items are there.
  useLayoutEffect(() => {
    const box = list.current;
    if (placed.current || loading || !box?.querySelector("[role=treeitem]")) return;
    placed.current = true;
    const row = box.querySelector<HTMLElement>('[aria-selected="true"] > :first-child');
    if (row) box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2;
    if (!searchable && !sheet) enter();
  }, [loading, nodes]);

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      enter();
    }
    if (e.key !== "Enter") return;
    e.preventDefault();
    // On a phone Return only puts the keyboard away.
    if (sheet) search.current?.blur();
    else {
      const choices = treeChoices(nodes, query, leavesOnly);
      const [first] = choices;
      if (first && choices.length === 1) onPick(first);
      else if (first) enter(first.id);
    }
  };

  return (
    <div data-slot="tree-select-panel" className={cn("flex flex-col", sheet && "min-h-0 flex-1")}>
      {searchable ? (
        <div className={cn("shrink-0", sheet ? "pb-2" : "border-b p-2")}>
          <SearchInput
            ref={search}
            value={query}
            onValueChange={setQuery}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            // A phone keyboard would cover the tree it is meant to narrow.
            autoFocus={!sheet}
            enterKeyHint="search"
            onKeyDown={onSearchKey}
          />
        </div>
      ) : null}
      <div
        ref={list}
        className={cn(
          "relative overflow-y-auto overscroll-contain",
          sheet
            ? "min-h-0 flex-1"
            : // The room of the popover is known a moment after it is drawn; without a height until then the list could not
              // be moved to the chosen row.
              "max-h-[min(20rem,calc(var(--radix-popover-content-available-height,100svh)-3.5rem))] p-1",
        )}
        // Up from the first row goes back to the search.
        onKeyDownCapture={(e) => {
          if (
            e.key !== "ArrowUp" ||
            !searchable ||
            e.target !== list.current?.querySelector("[role=treeitem]")
          )
            return;
          e.preventDefault();
          e.stopPropagation();
          search.current?.focus();
        }}
      >
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground text-sm">
            <Spinner />
            {loadingText}
          </div>
        ) : (
          <TreeView
            label={label}
            nodes={nodes}
            selected={value}
            onSelect={(node) => {
              if (!leavesOnly || !isBranch(node)) onPick(node);
            }}
            toggleOnSelect={leavesOnly}
            expanded={expanded}
            onExpandedChange={onExpandedChange}
            query={query}
            empty={<p className="px-3 py-6 text-center text-muted-foreground text-sm">{emptyText}</p>}
          />
        )}
      </div>
    </div>
  );
}
