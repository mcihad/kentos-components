import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { fitRow } from "../lib/fit-labels";
import type { TagColor } from "../lib/tag-color";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Badge } from "../ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { OverflowTip } from "./overflow-tip";

/*
 * Tags that people define and colour themselves: "üretim" in red, "test ortamı" in teal. A tag can lead somewhere, act,
 * and be taken off; a name that is longer than its place ends in "…" and stands whole in a tooltip.
 *
 *   <TagBadge name="üretim" color="red" />
 *   <TagBadge name="üretim" color="red" onRemove={() => remove("üretim")} />
 *   <TagBadge name="üretim" color="red" renderLink={(props) => <Link to="/etiketler/uretim" {...props} />} />
 *
 *   <TagList tags={server.tags} />
 *
 * What a record is or how it goes ("Taslak", "Çalışıyor") is a Badge with a variant: there the colour has a meaning.
 */

/** What `renderLink` receives: spread it on the link element (a router link). */
export type TagLinkProps = { className: string; children: ReactNode; "data-slot": "tag-name" };

export type TagBadgeProps = Omit<
  ComponentProps<typeof Badge>,
  "variant" | "tagColor" | "color" | "dot" | "pulse" | "asChild" | "children" | "onClick"
> & {
  name: string;
  /** Grey by default. */
  color?: TagColor;
  /** Makes the tag a link: `(props) => <Link to={…} {...props} />`. */
  renderLink?: (props: TagLinkProps) => ReactNode;
  /** Makes the tag a button, such as one that filters a list by it. */
  onClick?: () => void;
};

// The name is the link or the button, and takes presses on all of the tag: 24px high for a mouse, 40px for a finger.
const pressable =
  "after:absolute after:inset-x-0 after:inset-y-[min(0px,calc((100%_-_max(var(--touch-min),1.5rem))/2))] cursor-pointer";

/** A tag that people define: its name in the colour they gave it. */
export function TagBadge({
  name,
  color = "gray",
  renderLink,
  onClick,
  removeLabel,
  className,
  ...props
}: TagBadgeProps) {
  const say = useKitWords();
  const text = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState(false);
  const acts = renderLink !== undefined || onClick !== undefined;

  // biome-ignore lint/correctness/useExhaustiveDependencies: another name in a tag of the same width is measured again.
  useLayoutEffect(() => {
    const box = text.current;
    if (!box) return;
    const look = () => {
      const label = box.firstElementChild;
      setCut(label !== null && label.scrollWidth > label.clientWidth);
    };
    look();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(look);
    watch.observe(box);
    return () => watch.disconnect();
  }, [name]);

  const label: TagLinkProps = {
    className: cn("truncate leading-normal outline-none", acts && pressable),
    children: name,
    "data-slot": "tag-name",
  };
  return (
    <Badge
      data-slot="tag-badge"
      tagColor={color}
      removeLabel={removeLabel ?? say("{0} etiketini kaldır", name)}
      className={cn(
        "relative overflow-visible has-[[data-slot=tag-name]:focus-visible]:shadow-(--focus-shadow)",
        acts && "hover:[--tag-mix:var(--tag-fill-hover)]",
        className,
      )}
      {...props}
    >
      <span
        ref={text}
        data-slot="tag-text"
        data-own-tip={cut ? "" : undefined}
        // Asks for the width of the name and can do with less, so a long name widens nothing around the tag.
        className="grid min-w-0 grid-cols-[minmax(0,max-content)]"
      >
        {renderLink ? (
          renderLink(label)
        ) : onClick ? (
          <button type="button" onClick={onClick} {...label} />
        ) : (
          // Without a mouse the focus brings the whole of a cut name.
          <span tabIndex={cut ? 0 : undefined} {...label} />
        )}
      </span>
      {/* A tap opens it where the tag does nothing else. */}
      {cut ? <OverflowTip box={text} item='[data-slot="tag-text"]' tap={!acts} /> : null}
    </Badge>
  );
}

/** A tag in a `TagList`: what it is called, its colour, and what a press on it does. */
export type TagListItem = Pick<TagBadgeProps, "name" | "color" | "icon" | "renderLink" | "onClick">;

const lineHeight = { sm: "h-5", md: "h-6", lg: "h-7" } as const;

/** "+3" at the end of a list. It is called by the names it stands for, so the tooltip with them does not describe it too. */
function Counter({
  rest,
  most,
  size,
  "aria-describedby": _,
  ...props
}: ComponentProps<"button"> & {
  rest: readonly TagListItem[];
  /** The largest number it can come to; it is as wide as this one. */
  most: number;
  size: keyof typeof lineHeight;
}) {
  const say = useKitWords();
  return (
    <Badge
      asChild
      variant="outline"
      size={size}
      className="touch-area relative max-w-none cursor-default overflow-visible"
    >
      <button
        type="button"
        aria-label={
          rest.length
            ? say("{0} etiket daha: {1}", rest.length, rest.map((tag) => tag.name).join(", "))
            : undefined
        }
        {...props}
      >
        <span
          data-most={`+${most}`}
          className="grid text-center before:invisible before:h-0 before:content-[attr(data-most)]"
        >
          {rest.length ? `+${rest.length}` : null}
        </span>
      </button>
    </Badge>
  );
}

/** The laid out width of a box: whole, and the same while a dialog around it grows into place. */
const widthOf = (el: Element) => Number.parseFloat(getComputedStyle(el).width);

/** What the padding and the border of a box leave of its width. */
const roomIn = (el: Element) => {
  const { paddingLeft, paddingRight, borderLeftWidth, borderRightWidth } = getComputedStyle(el);
  return [paddingLeft, paddingRight, borderLeftWidth, borderRightWidth].reduce(
    (room, side) => room - (Number.parseFloat(side) || 0),
    widthOf(el),
  );
};

/**
 * Whether a box stands in a column that grows with what its cells ask for: not in one whose width the table or the cell
 * limits, nor in a cell that a narrow screen shows as a block.
 */
const inColumn = (el: Element) => {
  const cell = el.parentElement;
  if (!cell) return false;
  const { display, maxWidth } = getComputedStyle(cell);
  const table = cell.closest("table");
  return (
    display === "table-cell" &&
    // More than a list ever asks for, with the padding of the cell.
    !(Number.parseFloat(maxWidth) < 240) &&
    !(table && getComputedStyle(table).tableLayout === "fixed")
  );
};

/**
 * The tags of a record in one line. As many as have room are shown, then "+3" with the names of the others in a tooltip;
 * for a table cell, a card, a header. A column that has to be narrow, because its table scrolls sideways, still shows the
 * first tag, up to 8rem of it, and the counter.
 */
export function TagList({
  tags,
  max,
  size = "md",
  className,
  style,
  ...props
}: Omit<ComponentProps<"ul">, "children"> & {
  tags: readonly TagListItem[];
  /** No more than this many, however much room there is. */
  max?: number;
  size?: keyof typeof lineHeight;
}) {
  const say = useKitWords();
  const list = useRef<HTMLUListElement>(null);
  const [fit, setFit] = useState({ count: tags.length, counter: 0, first: 0 });
  const drawn = max === undefined ? tags : tags.slice(0, Math.max(1, max));
  const more = drawn.length < tags.length;
  const shown = Math.min(fit.count, drawn.length);
  const rest = tags.slice(shown);

  // Every tag is in the line at its own width, also one without room, so that the list asks for the same width whatever
  // it shows: a table column that goes by it would else grow and shrink with its own answer.
  // biome-ignore lint/correctness/useExhaustiveDependencies: other tags are measured again.
  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    const measure = () => {
      const counter = box.querySelector(':scope > [data-slot="tag-list-rest"] > *');
      const room = roomIn(box);
      // Not on the screen, such as in a closed tab.
      if (!(room > 0)) return;
      const widths = [...box.querySelectorAll(':scope > [data-slot="tag-list-item"]')].map((item) => {
        const name = item.querySelector('[data-slot="tag-name"]');
        // With what "…" hides of a name.
        return widthOf(item) + (name ? name.scrollWidth - name.clientWidth : 0);
      });
      const gap = Number.parseFloat(getComputedStyle(box).columnGap) || 0;
      const counterWidth = counter ? widthOf(counter) : 0;
      const next = {
        count: fitRow(widths, { room, gap, counter: counterWidth, more }),
        counter: counter ? counterWidth + gap : 0,
        // One more: what a name hides is known in whole pixels only, and with less than all of them it ends in "…".
        first: inColumn(box) ? Math.ceil(widths[0] ?? 0) + 1 : 0,
      };
      // For the same reason a cut name comes out a pixel wider or narrower than a whole one.
      setFit((now) =>
        now.count === next.count && now.counter === next.counter && Math.abs(now.first - next.first) < 2
          ? now
          : next,
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    // At once: a later drawing would show a second line for a moment.
    const watch = new ResizeObserver(() => flushSync(measure));
    watch.observe(box);
    // A list that asks for a width keeps it in a cell that has less all of a sudden.
    if (box.parentElement) watch.observe(box.parentElement);
    for (const item of box.children) watch.observe(item);
    return () => watch.disconnect();
  }, [drawn.map((tag) => tag.name).join("\n"), tags.length, more, size]);

  if (!tags.length) return null;
  const counter = <Counter rest={rest} most={tags.length - 1} size={size} />;
  return (
    <ul
      ref={list}
      data-slot="tag-list"
      aria-label={say("Etiketler")}
      className={cn(
        "relative flex min-w-(--tag-list-min,0px) max-w-full flex-wrap items-center gap-x-1",
        lineHeight[size],
        className,
      )}
      style={
        {
          "--tag-list-min": fit.first ? `calc(min(${fit.first}px, 8rem) + ${fit.counter}px)` : undefined,
          ...style,
        } as CSSProperties
      }
      {...props}
    >
      {drawn.map((tag, index) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: two tags may have the same name.
          key={index}
          data-slot="tag-list-item"
          className={cn("flex min-w-0 max-w-full", index >= shown && "invisible order-2 h-0 overflow-clip")}
          style={
            shown === 1 && index === 0 && rest.length
              ? { maxWidth: `calc(100% - ${fit.counter}px)` }
              : undefined
          }
        >
          <TagBadge
            name={tag.name}
            color={tag.color}
            icon={tag.icon}
            renderLink={tag.renderLink}
            onClick={tag.onClick}
            size={size}
          />
        </li>
      ))}
      {tags.length > 1 ? (
        // It comes where the tags have no room, and takes no width of the line, which would change what the list asks for.
        // With `max` it is always there and has a width of its own, or it would take the place of the last tag. Without a
        // rest it is there to be measured.
        <li
          data-slot="tag-list-rest"
          className={cn(
            "flex",
            rest.length ? cn("order-1", !more && "-mr-1 w-0") : "invisible absolute left-0",
          )}
        >
          {rest.length ? (
            <Tooltip openOnTap>
              <TooltipTrigger asChild>{counter}</TooltipTrigger>
              <TooltipContent className="max-w-72 text-left">
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {rest.map((tag, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: two tags may have the same name.
                    <li key={index} className="flex min-w-0 items-center gap-1.5">
                      <span
                        aria-hidden
                        className="size-2 shrink-0 rounded-full forced-color-adjust-none"
                        style={{ backgroundColor: `var(--tag-${tag.color ?? "gray"})` }}
                      />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{tag.name}</span>
                    </li>
                  ))}
                </ul>
              </TooltipContent>
            </Tooltip>
          ) : (
            counter
          )}
        </li>
      ) : null}
    </ul>
  );
}
