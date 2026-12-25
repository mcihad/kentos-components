import { Slot } from "radix-ui";
import {
  type ComponentProps,
  cloneElement,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type SyntheticEvent,
  useId,
  useRef,
  useState,
} from "react";
import { cn, idRefs } from "../lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

/*
 * Why a button cannot be used now. One that is only `disabled` gives no answer:
 * the keyboard passes it by, and the pointer finds nothing there. In here it
 * stays a stop of the keyboard and does nothing; the reason stands in a tooltip
 * under the pointer, with the focus, and after a press or a tap, and a screen
 * reader says it after the name. ToolbarButton and PageAction use it themselves.
 *
 *   <DisabledReason reason={approved ? undefined : "Önce bir sürümü onaylayın."}>
 *     <Button onClick={run}>Çalıştır</Button>
 *   </DisabledReason>
 *
 * A menu (ActionMenu, a trigger with asChild) goes around it or into it.
 */

/** Whether a key would open the menu of the button: that happens on the key, before a click comes of it. */
const opensMenu = ({ key, target }: KeyboardEvent) =>
  (key === "Enter" || key === " " || key === "ArrowDown") &&
  (target as Element).hasAttribute("aria-haspopup");

/**
 * Switches a button or a link off as long as there is a reason, and says it. Every other prop goes to the button, which
 * is how a menu around it reaches it.
 */
export function DisabledReason({
  reason,
  label,
  className,
  children,
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  /** Why it cannot be used now, best with what to do about it. Without a reason the button works. */
  reason?: ReactNode;
  /** The name of a button that shows only its icon, for the tooltip: above the reason, or alone. */
  label?: string;
  /**
   * For the box around the button, which the button fills: its place in a row, its width, and its corners if the button
   * has others than `rounded-md`.
   */
  className?: string;
  /** One button or link, without a tooltip of its own; or the `ActionMenu` or the trigger that has the button in it. */
  children: ReactElement<ComponentProps<"button">>;
}) {
  const id = useId();
  const box = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const off = Boolean(reason);
  const speaks = off || label !== undefined;
  // Or it would come back by itself with the next reason.
  if (open && !speaks) setOpen(false);
  // To React the open list of a menu in here stands in the box: moving about in it does not ask for the name.
  const show = (next: boolean) =>
    setOpen(next && speaks && !box.current?.querySelector('[aria-haspopup][aria-expanded="true"]'));
  // All that a press does while it is off.
  const answer = (e: SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(true);
  };
  return (
    <Tooltip open={open && speaks} onOpenChange={show}>
      <TooltipTrigger asChild>
        {/* The box is there without a reason too: the button stays the same one, and whoever is on it stays there. */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: it only takes the pointer for the button in it, which is the control. */}
        <span
          ref={box}
          data-slot="disabled-reason"
          className={cn(
            // The button fills the box, so a width that the box gets is that of the button.
            "relative inline-flex shrink-0 rounded-md *:max-w-full *:grow",
            // The ring of the button would be as pale as the button.
            off && "cursor-not-allowed has-[:focus-visible]:shadow-(--focus-shadow)",
            className,
          )}
          onFocus={(e) => {
            if (e.target.matches(":focus-visible")) show(true);
          }}
          // A tooltip goes with a press, but this press asks for the reason.
          onPointerDown={off ? (e) => e.preventDefault() : undefined}
          onClickCapture={off ? answer : undefined}
          onKeyDownCapture={off ? (e) => opensMenu(e) && answer(e) : undefined}
        >
          <Slot.Root {...props}>
            {off
              ? cloneElement(children, {
                  // Not `disabled`, which would take it out of the reach of the keyboard.
                  disabled: undefined,
                  "aria-disabled": true,
                  "aria-describedby": idRefs(id, children.props["aria-describedby"]),
                  // The box has the pointer, so nothing here answers it, not even a link.
                  className: cn(children.props.className, "pointer-events-none opacity-50"),
                })
              : children}
          </Slot.Root>
          {off ? (
            <span id={id} hidden>
              {reason}
            </span>
          ) : null}
        </span>
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        collisionPadding={8}
        className={off ? "max-w-64" : undefined}
        onPointerDownOutside={(e) => {
          if (off && box.current?.contains(e.target as Node)) e.preventDefault();
        }}
      >
        {label ? <span className="block">{label}</span> : null}
        {off ? <span className={label ? "block font-normal" : undefined}>{reason}</span> : null}
      </TooltipContent>
    </Tooltip>
  );
}
