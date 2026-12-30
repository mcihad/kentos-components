import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { XIcon } from "lucide-react";
import { Slot } from "radix-ui";
import type { TagColor } from "../lib/tag-color";
import { cn } from "../lib/utils";

/*
 * Small labels: statuses, counts, tags. Tones use the status tokens (soft
 * fill, *-fg text, 4.5:1 contrast) and follow the accent and dark mode;
 * solid variants (default, destructive) are for counts that must stand out.
 * A badge can lead with a dot (pulsing for live states) or an icon, and can
 * be removable (filter chips, tags). `tagColor` is for tags that people name
 * and colour themselves; it says nothing about a state (common/tag-badge).
 */

const badgeVariants = cva(
  // In the middle of its line: a badge that begins with a dot would stand lower than one that begins with an icon.
  "inline-flex w-fit max-w-full shrink-0 items-center align-middle justify-center gap-1 overflow-hidden whitespace-nowrap border font-medium tabular leading-none [&_.truncate]:leading-normal transition-[color,background-color,box-shadow] duration-(--duration-fast) focus-visible:shadow-(--focus-shadow) focus-visible:outline-none [&>svg]:pointer-events-none [&>svg]:shrink-0",
  {
    variants: {
      variant: {
        // Solid
        default: "border-transparent bg-primary text-primary-foreground [a&]:hover:bg-(--brand-bg-hover)",
        destructive: "border-transparent bg-(--danger-bg) text-(--danger-fg) [a&]:hover:bg-(--danger-bg-hover)",
        // Soft tones
        secondary: "border-transparent bg-(--surface-muted) text-foreground [a&]:hover:bg-(--surface-active)",
        neutral:
          "border-(--status-neutral-border) bg-(--status-neutral-bg) text-(--status-neutral-fg) [a&]:hover:bg-(--surface-active)",
        brand: "border-(--border-brand)/25 bg-brand-subtle text-brand-ink",
        info: "border-(--status-info-border) bg-(--status-info-bg) text-(--status-info-fg)",
        success: "border-(--status-success-border) bg-(--status-success-bg) text-(--status-success-fg)",
        warning: "border-(--status-warning-border) bg-(--status-warning-bg) text-(--status-warning-fg)",
        danger: "border-(--status-danger-border) bg-(--status-danger-bg) text-(--status-danger-fg)",
        // Quiet
        outline: "border-(--border-default) text-foreground [a&]:hover:bg-(--surface-hover)",
        ghost: "border-transparent text-muted-foreground [a&]:hover:bg-(--surface-hover)",
        link: "border-transparent text-link underline-offset-4 [a&]:hover:underline",
      },
      size: {
        sm: "h-5 px-1.5 text-2xs [&>svg]:size-3",
        md: "h-6 px-2 text-xs [&>svg]:size-3.5",
        lg: "h-7 px-2.5 text-sm [&>svg]:size-4",
      },
      shape: {
        pill: "rounded-full",
        square: "rounded-sm",
      },
    },
    defaultVariants: { variant: "default", size: "md", shape: "pill" },
  },
);

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

// The tone of the `tag-tone` utility (tokens.css), which mixes the fill, the line and the text from it.
const tagTone: Record<TagColor, string> = {
  gray: "[--tag-tone:var(--tag-gray)]",
  red: "[--tag-tone:var(--tag-red)]",
  orange: "[--tag-tone:var(--tag-orange)]",
  amber: "[--tag-tone:var(--tag-amber)]",
  green: "[--tag-tone:var(--tag-green)]",
  teal: "[--tag-tone:var(--tag-teal)]",
  blue: "[--tag-tone:var(--tag-blue)]",
  indigo: "[--tag-tone:var(--tag-indigo)]",
  purple: "[--tag-tone:var(--tag-purple)]",
  pink: "[--tag-tone:var(--tag-pink)]",
};

function Badge({
  className,
  variant = "default",
  tagColor,
  size = "md",
  shape = "pill",
  dot = false,
  pulse = false,
  icon: Icon,
  onRemove,
  removeLabel,
  asChild = false,
  children,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    /** The colour of a tag that people define, in place of `variant`: a colour they chose, not a state. */
    tagColor?: TagColor;
    /** A leading dot in the current colour; pulse for live states ("Canlı"). */
    dot?: boolean;
    pulse?: boolean;
    icon?: React.ComponentType<{ className?: string }>;
    /** Shows a remove button (filter chips, tags). */
    onRemove?: () => void;
    removeLabel?: string;
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "span";
  const name = typeof children === "string" ? `${children} kaldır` : "Kaldır";
  return (
    <Comp
      data-slot="badge"
      data-variant={tagColor ? undefined : variant}
      data-tag-color={tagColor}
      className={cn(
        badgeVariants({ variant: tagColor ? null : variant, size, shape }),
        tagColor && [
          "tag-tone [a&]:hover:[--tag-mix:var(--tag-fill-hover)] [button&]:hover:[--tag-mix:var(--tag-fill-hover)]",
          tagTone[tagColor],
        ],
        // Removable chips grow on phones and touch screens (DESIGN.md M2); overflow shows
        // the remove button's hit area, which reaches past the chip's edge.
        onRemove && "overflow-visible pr-0.5 max-md:h-9 max-md:pl-3 pointer-coarse:h-9 pointer-coarse:pl-3",
        className,
      )}
      {...props}
    >
      {dot ? (
        <span aria-hidden className="relative flex size-1.5 shrink-0">
          {pulse ? (
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60 motion-reduce:animate-none" />
          ) : null}
          <span className="relative inline-flex size-1.5 rounded-full bg-current forced-colors:bg-[CanvasText]" />
        </span>
      ) : null}
      {Icon ? <Icon /> : null}
      <Slot.Slottable>
        {!asChild && isText(children) ? (
          // Its own box, so a label longer than the room ends in an ellipsis; loose
          // text in a flex row cannot shrink. leading-normal keeps the clip below
          // the descenders (ş, ç, ğ, y), which a 1em box would cut.
          <span className="min-w-0 truncate leading-normal">{children}</span>
        ) : (
          children
        )}
      </Slot.Slottable>
      {onRemove ? (
        <button
          type="button"
          aria-label={removeLabel ?? name}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          // A 32px button on touch with a 40px hit area (DESIGN.md M2); the look is unchanged.
          className="relative ml-0.5 grid size-[1.25em] shrink-0 place-items-center rounded-full opacity-70 outline-none transition-opacity after:absolute after:-inset-1 after:content-[''] hover:bg-current/15 hover:opacity-100 focus-visible:shadow-(--focus-shadow) max-md:size-8 pointer-coarse:size-8"
        >
          <XIcon className="size-[0.85em]" />
        </button>
      ) : null}
    </Comp>
  );
}

// Plain text, alone or in pieces ({count} kişi): the label a badge can shorten.
function isText(node: React.ReactNode): boolean {
  if (typeof node === "string" || typeof node === "number") return true;
  return Array.isArray(node) && node.length > 0 && node.every((n) => typeof n === "string" || typeof n === "number");
}

/** Formats a count for a badge: 120 → "99+" with the default max. */
function formatCount(count: number, max = 99) {
  return count > max ? `${max}+` : String(count);
}

/**
 * Puts a count or dot on the top-right corner of its child (an icon button,
 * an avatar). Hidden at zero unless showZero.
 */
function BadgeAnchor({
  count,
  max = 99,
  dot = false,
  showZero = false,
  variant = "destructive",
  label,
  className,
  children,
}: {
  count?: number;
  max?: number;
  /** A plain dot instead of a number. */
  dot?: boolean;
  showZero?: boolean;
  variant?: "default" | "destructive" | "brand" | "warning" | "success" | "info";
  /** Screen-reader text, e.g. "3 okunmamış bildirim". */
  label?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const visible = dot || (count !== undefined && (count > 0 || showZero));
  return (
    <span data-slot="badge-anchor" className={cn("relative inline-flex", className)}>
      {children}
      {visible ? (
        <span
          data-slot="badge-anchor-count"
          className={cn(
            badgeVariants({ variant, size: "sm" }),
            // max-w-none: a corner count may overhang a small child ("99+" on an avatar).
            "pointer-events-none absolute -top-1 -right-1 min-w-5 max-w-none animate-in shadow-[0_0_0_2px_var(--surface-card)] duration-200 zoom-in-50",
            dot && "size-2.5 min-w-0 p-0",
          )}
        >
          {dot ? null : formatCount(count ?? 0, max)}
          {label ? <span className="sr-only">{label}</span> : null}
        </span>
      ) : null}
    </span>
  );
}

export { Badge, BadgeAnchor, badgeVariants, formatCount };
