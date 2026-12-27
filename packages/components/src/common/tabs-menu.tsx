import { ChevronDownIcon } from "lucide-react";
import { type ComponentType, type CSSProperties, type RefObject, useLayoutEffect, useState } from "react";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { ActionMenu } from "./action-menu";

/*
 * What a row of tabs has no room for. A row that does not fit scrolls, by the wheel, a finger or the keys, and a menu at
 * its end names the tabs that it does not show whole: a dropdown on desktop, a bottom sheet on phones. `Tabs`, `TabsNav`
 * and `PageTabs` have it by themselves; a row of tabs of your own takes the hook and the menu:
 *
 *   const strip = useRef<HTMLDivElement>(null);
 *   const { overflows, start, end, hidden } = useTabsOverflow(strip);
 *   <div className="flex min-w-0">                         // the frame: the strip and the menu, nothing else
 *     <div ref={strip} className="relative flex min-w-0 flex-1 overflow-x-auto" style={tabsFade(start, end)}>
 *       {tabs.map((tab) => <button key={tab.id} data-tab-id={tab.id} …>{tab.label}</button>)}
 *     </div>
 *     {overflows ? <TabsMenu hidden={hidden} onSelect={open} /> : null}
 *   </div>
 */

/** A tab that its row does not show whole. */
export type HiddenTab = {
  /** The `data-tab-id` of the tab. */
  id: string;
  label: string;
  current: boolean;
  disabled: boolean;
};

/** What a row of tabs has no room for: the ends that hide tabs, and which ones. */
export type TabsOverflow = {
  /** The row does not fit, so its menu stands at its end, wherever it is scrolled to. */
  overflows: boolean;
  start: boolean;
  end: boolean;
  hidden: readonly HiddenTab[];
};

const fits: TabsOverflow = { overflows: false, start: false, end: false, hidden: [] };

const px = (value: string) => Number.parseFloat(value) || 0;

function hiddenTab(tab: HTMLElement): HiddenTab {
  const words = (part: Element | null) => part?.textContent?.trim().replace(/\s+/g, " ") ?? "";
  const label = words(tab.querySelector("[data-tab-label]") ?? tab);
  const badge = words(tab.querySelector('[data-slot="tabs-badge"]'));
  return {
    id: tab.dataset.tabId ?? "",
    label: badge && label !== badge ? `${label} (${badge})` : label,
    current: tab.matches('[data-state="active"], [data-active], [aria-selected="true"], [aria-current]'),
    disabled: tab.matches(':disabled, [aria-disabled="true"]'),
  };
}

function overflowOf(strip: HTMLElement, frame: HTMLElement): TabsOverflow {
  const style = getComputedStyle(strip);
  // The room of the row without its menu, so the menu does not decide about itself. A strip may reach beyond its frame,
  // for the focus rings at its ends.
  const room = frame.clientWidth - px(style.marginLeft) - px(style.marginRight);
  if (strip.scrollWidth <= room + 1) return fits;
  const box = strip.getBoundingClientRect();
  const left = box.left + px(style.paddingLeft) - 1;
  const right = box.right - px(style.paddingRight) + 1;
  return {
    overflows: true,
    start: strip.scrollLeft > 1,
    end: strip.scrollLeft < strip.scrollWidth - strip.clientWidth - 1,
    hidden: Array.from(strip.querySelectorAll<HTMLElement>("[data-tab-id]"))
      .filter((tab) => {
        const own = tab.getBoundingClientRect();
        return own.left < left || own.right > right;
      })
      .map(hiddenTab),
  };
}

const faded = "1.5rem";

/** The style of the strip, so a tab that it does not show whole fades out instead of being cut off. */
export function tabsFade(start: boolean, end: boolean): CSSProperties | undefined {
  if (!start && !end) return undefined;
  const mask = `linear-gradient(to right, ${start ? `transparent, black ${faded}` : "black"}, ${
    end ? `black calc(100% - ${faded}), transparent` : "black"
  })`;
  return { maskImage: mask, WebkitMaskImage: mask };
}

/** Two looks at a row that say the same draw nothing again. */
const wordsOf = ({ hidden, ...ends }: TabsOverflow) => JSON.stringify([ends, hidden]);

/**
 * What the row of tabs in `strip` has no room for, while it scrolls, changes its size or gets other tabs. The strip
 * scrolls sideways and stands with the menu, and nothing else, in a frame of its own; each tab carries `data-tab-id`.
 * `enabled={false}` measures nothing, such as in a column of tabs.
 */
export function useTabsOverflow(strip: RefObject<HTMLElement | null>, enabled = true): TabsOverflow {
  const [overflow, setOverflow] = useState(fits);
  useLayoutEffect(() => {
    const row = strip.current;
    const frame = row?.parentElement;
    if (!row || !frame || !enabled) return;
    const look = () => {
      const next = overflowOf(row, frame);
      setOverflow((was) => (wordsOf(was) === wordsOf(next) ? was : next));
    };
    const resize = new ResizeObserver(look);
    // The row keeps its width while its tabs change theirs, such as one that is named after its record.
    const watch = () => {
      resize.disconnect();
      for (const box of [frame, row, ...row.children]) resize.observe(box);
    };
    const change = new MutationObserver(() => {
      watch();
      look();
    });
    look();
    watch();
    change.observe(row, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["data-state", "data-active", "aria-disabled", "disabled"],
    });
    row.addEventListener("scroll", look, { passive: true });
    return () => {
      resize.disconnect();
      change.disconnect();
      row.removeEventListener("scroll", look);
    };
  }, [strip, enabled]);
  return enabled ? overflow : fits;
}

/**
 * The menu at the end of a row of tabs that does not fit: how many tabs it does not show whole, and a list of them to go
 * to. Show it while `overflows` of `useTabsOverflow` says so.
 */
export function TabsMenu({
  hidden,
  iconOf,
  onSelect,
  label: ownLabel,
  className,
}: {
  hidden: readonly HiddenTab[];
  /** The icon of a tab by its id. */
  iconOf?: (id: string) => ComponentType<{ className?: string }> | undefined;
  onSelect: (id: string) => void;
  /** Name of the button and title of the phone sheet. */
  label?: string;
  className?: string;
}) {
  const say = useKitWords();
  const label = ownLabel ?? say("Diğer sekmeler");
  return (
    <ActionMenu
      title={label}
      entries={hidden.map((tab) => ({
        label: tab.label,
        icon: iconOf?.(tab.id),
        checked: tab.current,
        disabled: tab.disabled,
        onSelect: () => onSelect(tab.id),
      }))}
    >
      <button
        type="button"
        data-slot="tabs-menu"
        aria-label={`${label}: ${hidden.length}`}
        title={label}
        className={cn(
          "flex h-[max(var(--control-h-sm),2.5rem)] shrink-0 items-center gap-0.5 self-center rounded-md px-1.5 font-semibold text-muted-foreground text-xs tabular outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) data-[state=open]:bg-(--surface-hover) data-[state=open]:text-foreground md:h-(--control-h-sm)",
          className,
        )}
      >
        +{hidden.length}
        <ChevronDownIcon aria-hidden className="size-4" />
      </button>
    </ActionMenu>
  );
}
