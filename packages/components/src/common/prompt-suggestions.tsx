import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";

/** A prompt the user can start with. */
export type PromptSuggestion = {
  id?: string;
  /** What the button says. */
  label: string;
  /** A second line on cards. */
  description?: string;
  icon?: LucideIcon;
  /** The text to send, when it differs from the label. */
  prompt?: string;
};

function normalise(item: string | PromptSuggestion): PromptSuggestion {
  return typeof item === "string" ? { label: item } : item;
}

/**
 * Prompts to start from: `chips` under the input (one scrolling row on
 * phones, wrapped on wide screens) or `cards` on an empty chat (two side by
 * side where there is room). Selecting one calls `onSelect` with it.
 */
export function PromptSuggestions({
  suggestions,
  onSelect,
  variant = "chips",
  label = "Önerilen sorular",
  className,
  ...props
}: Omit<ComponentProps<"ul">, "onSelect"> & {
  suggestions: readonly (string | PromptSuggestion)[];
  onSelect: (suggestion: PromptSuggestion) => void;
  variant?: "chips" | "cards";
  label?: string;
}) {
  const items = suggestions.map(normalise);
  const cards = variant === "cards";
  return (
    <ul
      data-slot="prompt-suggestions"
      data-variant={variant}
      aria-label={label}
      className={cn(
        cards
          ? // Two side by side where both have the room.
            "grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(15rem,calc(100%/3+1px))),1fr))] gap-2"
          : "relative -m-0.5 flex gap-2 overflow-x-auto p-0.5 scrollbar-none fade-end md:m-0 md:flex-wrap md:overflow-visible md:p-0 md:[mask-image:none]!",
        className,
      )}
      {...props}
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.id ?? item.label} className={cards ? "min-w-0" : "shrink-0"}>
            {cards ? (
              <button
                type="button"
                onClick={() => onSelect(item)}
                className="flex h-full w-full items-start gap-3 rounded-lg border bg-card p-3 text-start outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow)"
              >
                {Icon ? (
                  <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-subtle text-brand-ink">
                    <Icon aria-hidden className="size-4" />
                  </span>
                ) : null}
                <span className="grid min-w-0 gap-0.5">
                  <span className="font-medium text-sm text-strong">{item.label}</span>
                  {item.description ? (
                    <span className="text-muted-foreground text-xs leading-5">{item.description}</span>
                  ) : null}
                </span>
              </button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSelect(item)}
                className="rounded-full font-normal"
              >
                {Icon ? <Icon aria-hidden /> : null}
                {item.label}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
