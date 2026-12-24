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
 */

/** Whether a key would open the menu of the button: that happens on the key, before a click comes of it. */
const opensMenu = ({ key, target }: KeyboardEvent) =>
  (key === "Enter" || key === " " || key === "ArrowDown") &&
  (target as Element).hasAttribute("aria-haspopup");

/** Switches a button or a link off as long as there is a reason, and says it. */
export function DisabledReason({
  reason,
  label,
  className,
  children,
}: {
  /** Why it cannot be used now, best with what to do about it. Without a reason the button works. */
  reason?: ReactNode;
  /** The name of a button that shows only its icon, for the tooltip: above the reason, or alone. */
  label?: string;
  /**
   * For the box around the button, which the button fills: its place in a row, its width, and its corners if the button
   * has others than `rounded-md`.
   */
  className?: string;
  /**
   * One button or link, without a tooltip of its own; for a menu its trigger with the button in it. A link (`asChild`)
   * that is `disabled` is off without a reason too.
   */
  children: ReactElement<ComponentProps<"button"> & { asChild?: boolean }>;
}) {
  const id = useId();
  const box = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const said = Boolean(reason);
  // A link knows no `disabled`: it would look ready, and still lead away.
  const off = said || Boolean(children.props.asChild && children.props.disabled);
  const speaks = said || label !== undefined;
  // Or it would come back by itself with the next reason.
  if (open && !speaks) setOpen(false);
  // All that a press does while it is off.
  const answer = (e: SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(speaks);
  };
  return (
    <Tooltip open={open && speaks} onOpenChange={(next) => setOpen(next && speaks)}>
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
            if (e.target.matches(":focus-visible")) setOpen(speaks);
          }}
          // A tooltip goes with a press, but this press asks for the reason.
          onPointerDown={off ? (e) => e.preventDefault() : undefined}
          onClickCapture={off ? answer : undefined}
          onKeyDownCapture={off ? (e) => opensMenu(e) && answer(e) : undefined}
        >
          {off
            ? cloneElement(children, {
                // Not `disabled`, which would take it out of the reach of the keyboard.
                disabled: undefined,
                "aria-disabled": true,
                "aria-describedby": idRefs(said ? id : undefined, children.props["aria-describedby"]),
                // The box has the pointer, so nothing here answers it, not even a link.
                className: cn(children.props.className, "pointer-events-none opacity-50"),
              })
            : children}
          {said ? (
            <span id={id} hidden>
              {reason}
            </span>
          ) : null}
        </span>
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        collisionPadding={8}
        className={said ? "max-w-64" : undefined}
        onPointerDownOutside={(e) => {
          if (off && box.current?.contains(e.target as Node)) e.preventDefault();
        }}
      >
        {label ? <span className="block">{label}</span> : null}
        {said ? <span className={label ? "block font-normal" : undefined}>{reason}</span> : null}
      </TooltipContent>
    </Tooltip>
  );
}
