import { ChevronRightIcon } from "lucide-react";
import {
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { foldText } from "../lib/search";
import { cn } from "../lib/utils";
import { MarkedText } from "./marked-text";

/*
 * A tree of expandable items: source files, an organisation's teams,
 * nested categories, permissions by module. Follows the WAI-ARIA tree
 * pattern: one tab stop, Up/Down move through the visible items, Right opens
 * a branch or enters it, Left closes it or goes to the parent, Home/End jump
 * to the ends, "*" opens every sibling, typing a letter jumps to the next item
 * starting with it, Enter or Space selects.
 *
 * Expanded and selected items can be controlled or left to the tree. A
 * branch whose children are not loaded yet sets `hasChildren`; load them in
 * onExpandedChange.
 *
 * `checkable` puts a check box on every item instead of selecting one: the
 * checked leaves are the value, a branch shows whether all, some or none of
 * its leaves are checked. `query` filters the tree (see filterTree).
 *
 * For a tree that shows what is selected elsewhere, on a map or a drawing,
 * `selected` may hold several ids (the first has the tab stop and is scrolled
 * into sight), `onSelect` hears which keys were held, `toggleOnSelect={false}`
 * keeps a branch as it is when it is chosen, and `dense` sets the rows closer.
 *
 * `sections` sets the top items apart as headings, for a long tree of a few
 * large groups, such as the permissions of each module.
 *
 * For a tree beside which the chosen item is described, `selectOnFocus`
 * chooses the item that the arrow keys come to.
 *
 *   <TreeView
 *     label="Kaynak dosyalar"
 *     nodes={[{ id: "src", label: "src", children: [{ id: "app", label: "app.tsx", icon: FileIcon }] }]}
 *     defaultExpanded={["src"]}
 *     onSelect={(node) => open(node.id)}
 *   />
 */

type Icon = ComponentType<{ className?: string }>;

export type TreeNode = {
  id: string;
  label: ReactNode;
  /** Plain text of the label for type-ahead and search when `label` is not a string. */
  text?: string;
  /** An identifier shown in mono beside the label (a permission name, a path); searched too. */
  code?: string;
  /** Extra words the search matches. */
  keywords?: readonly string[];
  icon?: Icon;
  /** Shown before the label, such as the kind of the item in a `Badge`. The search does not read it. */
  badge?: ReactNode;
  /** Shown at the end of the row (a count, a badge). */
  aside?: ReactNode;
  children?: TreeNode[];
  /** A branch whose children are loaded on demand. */
  hasChildren?: boolean;
  /** Cannot be selected or checked; a disabled branch also locks the check boxes below it. */
  disabled?: boolean;
};

/** The keys that were held when an item was chosen: Ctrl (or ⌘) and Shift add to what is selected elsewhere. */
export type TreeSelectKeys = { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean };

const noKeys: TreeSelectKeys = { ctrlKey: false, metaKey: false, shiftKey: false };

/** The check box of an item: checked, not, or "mixed" for a branch with some leaves checked. */
export type TreeCheckState = boolean | "mixed";

type Visible = { node: TreeNode; level: number; parent: string | null; branch: boolean };

const isBranch = (node: TreeNode) => !!node.children?.length || !!node.hasChildren;

function flatten(
  nodes: TreeNode[],
  expanded: Set<string>,
  level = 1,
  parent: string | null = null,
): Visible[] {
  const out: Visible[] = [];
  for (const node of nodes) {
    const branch = isBranch(node);
    out.push({ node, level, parent, branch });
    if (branch && expanded.has(node.id) && node.children)
      out.push(...flatten(node.children, expanded, level + 1, node.id));
  }
  return out;
}

function labelText(node: TreeNode): string {
  return node.text ?? (typeof node.label === "string" ? node.label : "");
}

function textOf(node: TreeNode): string {
  return labelText(node).toLocaleLowerCase("tr");
}

const wordsOf = (query: string) => foldText(query.trim()).split(/\s+/).filter(Boolean);

/**
 * Filters `nodes` by folded words; `open` lists the branches to expand to show the matches, `found` the
 * matches themselves, without what leads to them and what is below them.
 */
function searchTree(
  nodes: TreeNode[],
  words: string[],
): { nodes: TreeNode[]; open: string[]; found: TreeNode[] } {
  const open: string[] = [];
  const found: TreeNode[] = [];
  const walk = (list: TreeNode[], missing: string[]): TreeNode[] => {
    const out: TreeNode[] = [];
    for (const node of list) {
      const own = foldText([labelText(node), node.code ?? "", ...(node.keywords ?? [])].join("\n"));
      const left = missing.filter((w) => !own.includes(w));
      if (left.length === 0) {
        // Every word is on this item or above it: keep its whole subtree, one level open.
        out.push(node);
        found.push(node);
        if (node.children?.length) open.push(node.id);
      } else if (node.children?.length) {
        const kept = walk(node.children, left);
        if (kept.length) {
          out.push({ ...node, children: kept });
          open.push(node.id);
        }
      }
    }
    return out;
  };
  return { nodes: walk(nodes, words), open, found };
}

/**
 * The nodes a search shows: items whose text, `code` or `keywords`, together
 * with those of their ancestors, contain every word of `query` (Turkish
 * letters and case ignored), with their ancestors; a matching branch keeps its
 * whole subtree. An empty result means nothing matched; an empty query returns
 * `nodes`.
 */
export function filterTree(nodes: TreeNode[], query: string): TreeNode[] {
  const words = wordsOf(query);
  return words.length ? searchTree(nodes, words).nodes : nodes;
}

/** The items that a search is for: `filterTree` without what leads to them and what is below them. */
export function findInTree(nodes: TreeNode[], query: string): TreeNode[] {
  const words = wordsOf(query);
  return words.length ? searchTree(nodes, words).found : [];
}

/** The items from the top of the tree down to `id`, the item itself last; empty when it is not there. */
export function treePath(nodes: readonly TreeNode[], id: string): TreeNode[] {
  for (const node of nodes) {
    if (node.id === id) return [node];
    const below = node.children ? treePath(node.children, id) : [];
    if (below.length) return [node, ...below];
  }
  return [];
}

/** `locked`: the box cannot change; `disabled`: the item or an ancestor is `disabled`. */
type CheckInfo = { state: TreeCheckState; locked: boolean; disabled: boolean };

/** The check state of every item below `nodes`, and whether it is locked by `disabled`. */
function checkInfo(nodes: TreeNode[], checked: Set<string>): Map<string, CheckInfo> {
  const map = new Map<string, CheckInfo>();
  const walk = (list: TreeNode[], lockedAbove: boolean) => {
    let all = 0;
    let allOn = 0;
    let free = 0;
    let freeOn = 0;
    for (const node of list) {
      const locked = lockedAbove || !!node.disabled;
      if (!isBranch(node)) {
        const on = checked.has(node.id);
        map.set(node.id, { state: on, locked, disabled: locked });
        all += 1;
        allOn += on ? 1 : 0;
        free += locked ? 0 : 1;
        freeOn += !locked && on ? 1 : 0;
        continue;
      }
      const c = walk(node.children ?? [], locked);
      // A branch follows the leaves that can change; with none, all of them.
      const [n, on] = c.free ? [c.free, c.freeOn] : [c.all, c.allOn];
      const state: TreeCheckState = n > 0 && on === n ? true : c.allOn > 0 ? "mixed" : false;
      // A branch without free leaves (all locked, or not loaded) has a locked box but still opens.
      map.set(node.id, { state, locked: locked || c.free === 0, disabled: locked });
      all += c.all;
      allOn += c.allOn;
      free += c.free;
      freeOn += c.freeOn;
    }
    return { all, allOn, free, freeOn };
  };
  walk(nodes, false);
  return map;
}

/** The leaves below `node` (or `node` itself) whose check box can change. */
function freeLeaves(node: TreeNode, info: Map<string, CheckInfo>): string[] {
  if (!isBranch(node)) return info.get(node.id)?.locked ? [] : [node.id];
  return (node.children ?? []).flatMap((child) => freeLeaves(child, info));
}

// The look of ui/checkbox, drawn without a control of its own: the treeitem
// carries aria-checked and the keyboard.
const stroke =
  "opacity-0 transition-[stroke-dashoffset,opacity] duration-(--duration-base) ease-(--ease-out) [stroke-dasharray:1] [stroke-dashoffset:1]";

function CheckMark({
  state,
  disabled,
  onClick,
}: {
  state: TreeCheckState;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const on = state === true;
  const mixed = state === "mixed";
  return (
    <span
      aria-hidden
      data-slot="tree-view-check"
      data-state={on ? "checked" : mixed ? "indeterminate" : "unchecked"}
      onClick={
        onClick &&
        ((e) => {
          e.stopPropagation();
          onClick();
        })
      }
      className={cn(
        "relative grid size-(--check) shrink-0 place-content-center rounded-sm border-(--choice-off) border-[1.5px] bg-(--input-bg) text-primary-foreground transition-colors duration-(--duration-fast)",
        "[--check:1.375rem] group-hover/tree-row:border-(--choice-off-hover) md:pointer-fine:[--check:1.125rem]",
        "after:absolute after:-inset-x-2 after:-inset-y-2.5 after:content-[''] md:pointer-fine:after:-inset-1",
        (on || mixed) && "border-primary bg-primary group-hover/tree-row:border-primary",
        disabled && "opacity-50",
      )}
    >
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-[calc(var(--check)*0.78)]"
      >
        <path
          d="M3 8.6 6.4 12 13 4.6"
          pathLength={1}
          className={cn(stroke, on && "opacity-100 [stroke-dashoffset:0]")}
        />
        <path
          d="M3.5 8h9"
          pathLength={1}
          className={cn(stroke, mixed && "opacity-100 [stroke-dashoffset:0]")}
        />
      </svg>
    </span>
  );
}

/** An ARIA tree: expandable items, selection or check boxes, and a search filter. */
export function TreeView({
  nodes,
  label,
  expanded: expandedProp,
  defaultExpanded = [],
  onExpandedChange,
  selected: selectedProp,
  defaultSelected = null,
  onSelect,
  onActivate,
  onItemContextMenu,
  toggleOnSelect = true,
  selectOnFocus = false,
  dense = false,
  sections = false,
  checkable = false,
  checked: checkedProp,
  defaultChecked = [],
  onCheckedChange,
  query = "",
  empty,
  className,
}: {
  nodes: TreeNode[];
  /** Accessible name of the tree. */
  label: string;
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (expanded: string[]) => void;
  /** The selected item; several when the tree shows what is selected elsewhere. */
  selected?: string | readonly string[] | null;
  defaultSelected?: string | null;
  onSelect?: (node: TreeNode, keys: TreeSelectKeys) => void;
  /** A double press on an item: open it, rename it. */
  onActivate?: (node: TreeNode) => void;
  /** Before a menu opens on an item: select it. The menu itself is around the tree (`ActionContextMenu`). */
  onItemContextMenu?: (node: TreeNode, event: MouseEvent) => void;
  /** Choosing a branch opens or closes it too (default true). */
  toggleOnSelect?: boolean;
  /** The item that the keys come to is chosen at once, for a tree beside which that item is described (default false). */
  selectOnFocus?: boolean;
  /** Rows as low as a small control, for a panel beside a drawing. */
  dense?: boolean;
  /** The top items stand out as headings with a line between them, and a line leads along what is below an item. */
  sections?: boolean;
  /** A check box on every item; checking replaces selecting. */
  checkable?: boolean;
  /** Ids of the checked leaves (with `checkable`). */
  checked?: string[];
  defaultChecked?: string[];
  onCheckedChange?: (checked: string[]) => void;
  /** Shows only what matches (filterTree), opens the way to it and marks the words. */
  query?: string;
  /** Shown instead of the tree when nothing matches the query, or there are no nodes. */
  empty?: ReactNode;
  className?: string;
}) {
  const [expandedState, setExpandedState] = useState(defaultExpanded);
  const [selectedState, setSelectedState] = useState<string | readonly string[] | null>(defaultSelected);
  const [checkedState, setCheckedState] = useState(defaultChecked);
  // Branches opened or closed during a search, for that query only: the
  // tree's own expanded state is back when the search is cleared.
  const [searchExpanded, setSearchExpanded] = useState<{ query: string; ids: string[] } | null>(null);
  const searchKey = wordsOf(query).join(" ");
  const search = useMemo(
    () => (searchKey ? searchTree(nodes, searchKey.split(" ")) : null),
    [nodes, searchKey],
  );
  const shown = search?.nodes ?? nodes;
  const expandedList = search
    ? searchExpanded?.query === searchKey
      ? searchExpanded.ids
      : search.open
    : (expandedProp ?? expandedState);
  const chosen = checkable ? null : selectedProp !== undefined ? selectedProp : selectedState;
  const chosenKey = typeof chosen === "string" ? chosen : (chosen ?? []).join("\n");
  const selection = useMemo(() => new Set(chosenKey ? chosenKey.split("\n") : []), [chosenKey]);
  const selected = typeof chosen === "string" ? chosen : (chosen?.[0] ?? null);
  const checkedList = checkedProp ?? checkedState;
  const expanded = useMemo(() => new Set(expandedList), [expandedList]);
  const visible = useMemo(() => flatten(shown, expanded), [shown, expanded]);
  const checks = useMemo(() => {
    if (!checkable) return null;
    const on = new Set(checkedList);
    const info = checkInfo(shown, on);
    if (shown === nodes) return info;
    // While searching, a box still says how much of its whole branch is checked. A press changes only the leaves shown.
    const whole = checkInfo(nodes, on);
    for (const [id, part] of info) info.set(id, { ...part, state: whole.get(id)?.state ?? part.state });
    return info;
  }, [checkable, nodes, shown, checkedList]);
  const [focused, setFocused] = useState<string | null>(null);
  const rows = useRef(new Map<string, HTMLElement>());
  const typed = useRef({ text: "", at: 0 });
  // Selected elsewhere: brought into sight, unless the tree has the focus and the person is walking in it.
  const several = Array.isArray(selectedProp);
  useEffect(() => {
    if (!several || !selected) return;
    const row = rows.current.get(selected);
    if (row && !row.closest('[data-slot="tree-view"]')?.contains(document.activeElement))
      row.firstElementChild?.scrollIntoView({ block: "nearest" });
  }, [several, selected]);

  // The tab stop: the focused item, else the selected one, else the first.
  const tabStop =
    (focused && visible.some((v) => v.node.id === focused) ? focused : null) ??
    (selected && visible.some((v) => v.node.id === selected) ? selected : null) ??
    visible[0]?.node.id;

  const setExpanded = useCallback(
    (next: string[]) => {
      if (searchKey) {
        setSearchExpanded({ query: searchKey, ids: next });
        return;
      }
      if (expandedProp === undefined) setExpandedState(next);
      onExpandedChange?.(next);
    },
    [searchKey, expandedProp, onExpandedChange],
  );

  const toggle = (id: string, open = !expanded.has(id)) => {
    if (open === expanded.has(id)) return;
    setExpanded(open ? [...expandedList, id] : expandedList.filter((e) => e !== id));
  };

  const select = (node: TreeNode, keys: TreeSelectKeys = noKeys) => {
    if (node.disabled) return;
    if (selectedProp === undefined) setSelectedState(node.id);
    onSelect?.(node, keys);
  };

  const toggleCheck = (node: TreeNode) => {
    const info = checks?.get(node.id);
    if (!checks || !info || info.locked) return;
    const leaves = freeLeaves(node, checks);
    if (leaves.length === 0) return;
    const have = new Set(checkedList);
    const next = leaves.every((id) => have.has(id))
      ? checkedList.filter((id) => !leaves.includes(id))
      : [...checkedList, ...leaves.filter((id) => !have.has(id))];
    if (checkedProp === undefined) setCheckedState(next);
    onCheckedChange?.(next);
  };

  const focusItem = (id: string | undefined) => {
    if (!id) return;
    setFocused(id);
    rows.current.get(id)?.focus();
  };

  /** Where a key goes: the item has the focus, and is chosen too where the tree says so. */
  const walkTo = (id: string | null | undefined) => {
    focusItem(id ?? undefined);
    const to = selectOnFocus && !checkable ? visible.find((v) => v.node.id === id)?.node : undefined;
    if (to) select(to);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = visible.findIndex((v) => v.node.id === (focused ?? tabStop));
    const item = visible[at];
    if (!item) return;
    const { node, branch, parent } = item;
    const open = expanded.has(node.id);
    let handled = true;
    switch (e.key) {
      case "ArrowDown":
        walkTo(visible[at + 1]?.node.id);
        break;
      case "ArrowUp":
        walkTo(visible[at - 1]?.node.id);
        break;
      case "ArrowRight":
        if (branch && !open) toggle(node.id, true);
        else if (branch && open) {
          const next = visible[at + 1];
          walkTo(next && next.level > item.level ? next.node.id : undefined);
        }
        break;
      case "ArrowLeft":
        if (branch && open) toggle(node.id, false);
        else walkTo(parent);
        break;
      case "Home":
        walkTo(visible[0]?.node.id);
        break;
      case "End":
        walkTo(visible.at(-1)?.node.id);
        break;
      case "Enter":
        // With check boxes Enter opens a branch and checks a leaf.
        if (!checkable) select(node, e);
        else if (branch) toggle(node.id);
        else toggleCheck(node);
        break;
      case " ":
        if (checkable) toggleCheck(node);
        else select(node, e);
        break;
      case "*": {
        const siblings = visible.filter((v) => v.parent === parent && v.branch).map((v) => v.node.id);
        setExpanded([...new Set([...expandedList, ...siblings])]);
        break;
      }
      default:
        handled = false;
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          // Type-ahead: letters typed within a second build up a prefix.
          const now = e.timeStamp;
          typed.current.text =
            (now - typed.current.at < 1000 ? typed.current.text : "") + e.key.toLocaleLowerCase("tr");
          typed.current.at = now;
          const prefix = typed.current.text;
          const order = [...visible.slice(at + (prefix.length === 1 ? 1 : 0)), ...visible.slice(0, at + 1)];
          const match = order.find((v) => textOf(v.node).startsWith(prefix));
          if (match) {
            walkTo(match.node.id);
            handled = true;
          }
        }
    }
    if (handled) e.preventDefault();
  };

  const marked = (text: string) => (search ? <MarkedText text={text} query={query} /> : text);

  const renderNodes = (list: TreeNode[], level: number): ReactNode =>
    list.map((node, i) => {
      const branch = isBranch(node);
      const open = expanded.has(node.id);
      const isSelected = selection.has(node.id);
      const check = checks?.get(node.id);
      const disabled = check ? check.disabled : node.disabled;
      // A locked branch with check boxes still opens: only its box is out of use.
      const inert = disabled && !(check && branch);
      // Faded parts of a disabled row; the aside stays readable, it often says why.
      const dim = inert && "opacity-50";
      const NodeIcon = node.icon;
      const heading = sections && level === 1;
      const nodeLabel = typeof node.label === "string" ? marked(node.label) : node.label;
      return (
        <div
          key={node.id}
          ref={(el) => {
            if (el) rows.current.set(node.id, el);
            else rows.current.delete(node.id);
          }}
          role="treeitem"
          data-node={node.id}
          aria-level={level}
          aria-setsize={list.length}
          aria-posinset={i + 1}
          aria-expanded={branch ? open : undefined}
          aria-selected={checkable ? undefined : isSelected}
          aria-checked={check ? check.state : undefined}
          aria-disabled={disabled || undefined}
          tabIndex={node.id === tabStop ? 0 : -1}
          onFocus={(e) => {
            if (e.target === e.currentTarget) setFocused(node.id);
          }}
          className={cn(
            "outline-none",
            heading && "border-(--border-subtle) not-last:border-b not-last:pb-px",
          )}
        >
          {/* biome-ignore lint/a11y/noStaticElementInteractions: the row is the treeitem's visual; keyboard handling lives on the tree. */}
          {/* biome-ignore lint/a11y/useKeyWithClickEvents: keyboard handling lives on the tree. */}
          <div
            onContextMenu={onItemContextMenu && ((e) => onItemContextMenu(node, e))}
            onDoubleClick={onActivate && (() => onActivate(node))}
            onClick={(e) => {
              focusItem(node.id);
              // A branch row opens or closes; a leaf row with a check box checks it.
              if (checkable) {
                if (branch) toggle(node.id);
                else toggleCheck(node);
                return;
              }
              select(node, e);
              if (branch && toggleOnSelect) toggle(node.id);
            }}
            style={{ paddingLeft: `calc(${level - 1} * 1.25rem + 0.25rem)` }}
            className={cn(
              "group/tree-row flex min-h-10 cursor-pointer select-none items-center gap-1.5 rounded-md pr-2 text-sm transition-colors duration-(--duration-fast)",
              dense ? "md:min-h-(--control-h-sm)" : "md:min-h-[max(var(--control-h-sm),2rem)]",
              // Room for the check box's touch area beside the chevron (8px).
              checkable && "max-md:gap-2 md:pointer-coarse:gap-2",
              // The item that has the focus holds the rows below it too, so only its own row, its child, shows it.
              "hover:bg-(--surface-hover) [:focus-visible>&]:shadow-(--focus-shadow)",
              heading && "font-medium text-strong md:min-h-10",
              isSelected &&
                "bg-(--surface-brand-subtle) font-medium text-(--text-brand) hover:bg-(--surface-brand-subtle)",
              inert && "pointer-events-none",
            )}
          >
            {branch ? (
              <button
                type="button"
                tabIndex={-1}
                aria-hidden
                onClick={(e) => {
                  e.stopPropagation();
                  focusItem(node.id);
                  toggle(node.id);
                }}
                className={cn(
                  "relative grid size-6 shrink-0 place-items-center rounded-sm text-muted-foreground after:absolute after:-inset-2 after:content-[''] hover:bg-(--surface-active) hover:text-foreground md:pointer-fine:after:hidden",
                  dim,
                )}
              >
                <ChevronRightIcon
                  className={cn(
                    "size-4 transition-transform duration-(--duration-fast) ease-(--ease-out)",
                    open && "rotate-90",
                  )}
                />
              </button>
            ) : (
              // The badge takes that room on a phone, where the name needs it.
              <span aria-hidden className={cn("size-6 shrink-0", node.badge && "max-md:hidden")} />
            )}
            {check ? (
              <CheckMark
                state={check.state}
                disabled={check.locked}
                onClick={
                  branch && !check.locked
                    ? () => {
                        focusItem(node.id);
                        toggleCheck(node);
                      }
                    : undefined
                }
              />
            ) : null}
            {NodeIcon ? (
              <NodeIcon
                className={cn(
                  "size-4 shrink-0 text-muted-foreground",
                  (isSelected || heading) && "text-(--text-brand)",
                  dim,
                )}
              />
            ) : null}
            {node.badge ? (
              <span data-slot="tree-view-badge" className={cn("me-0.5 flex shrink-0", dim)}>
                {node.badge}
              </span>
            ) : null}
            {/* The aside drops under the label when both do not fit (a long badge on a phone). */}
            <span
              className={cn(
                "flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1",
                dense ? "max-md:py-1" : "py-1",
              )}
            >
              {node.code ? (
                // Label and code: two lines on a phone, one from md.
                <span
                  className={cn(
                    "flex min-w-0 grow basis-32 flex-col md:flex-row md:items-baseline md:gap-2",
                    dim,
                  )}
                >
                  {/* Beside a badge a phone has no room for a long name on one line. */}
                  <span
                    className={cn("truncate", node.badge && "max-md:whitespace-normal max-md:break-words")}
                  >
                    {nodeLabel}
                  </span>
                  <span className="truncate font-mono text-muted-foreground text-xs">
                    {marked(node.code)}
                  </span>
                </span>
              ) : (
                <span className={cn("min-w-0 grow basis-32 truncate", dim)}>{nodeLabel}</span>
              )}
              {node.aside ? (
                <span
                  data-slot="tree-view-aside"
                  className="max-w-full truncate font-normal text-muted-foreground text-xs tabular"
                >
                  {node.aside}
                </span>
              ) : null}
            </span>
          </div>
          {branch && open && node.children?.length ? (
            // biome-ignore lint/a11y/useSemanticElements: role="group" is the tree pattern's subtree.
            <div
              role="group"
              // The line begins under the arrow that opened the item.
              style={{ "--tree-line": `calc(${level - 1} * 1.25rem + 1rem)` } as CSSProperties}
              className={cn(
                sections &&
                  "relative before:absolute before:inset-y-1 before:left-(--tree-line) before:w-px before:bg-(--border-subtle) before:content-['']",
                heading && "pb-2",
              )}
            >
              {renderNodes(node.children, level + 1)}
            </div>
          ) : null}
        </div>
      );
    });

  if (shown.length === 0 && empty !== undefined) return empty;

  return (
    <div
      role="tree"
      aria-label={label}
      aria-multiselectable={checkable || several || undefined}
      data-slot="tree-view"
      onKeyDown={onKeyDown}
      className={cn("grid grid-cols-1 gap-px", className)}
    >
      {renderNodes(shown, 1)}
    </div>
  );
}
