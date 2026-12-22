import { type ComponentProps, type ComponentType, type ReactNode, useId, useRef, useState } from "react";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Switch } from "../ui/switch";

/*
 * Settings that apply at once, one under another, as on a phone's settings
 * screen. A row's `onCheckedChange` may return a promise: the switch turns
 * at once, waits with a spinner and turns back, saying so, when saving fails.
 *
 *   <SwitchList title="Bildirimler">
 *     <SwitchRow title="SMS" checked={sms} onCheckedChange={(on) => save({ sms: on })} />
 *     <SwitchRow title="E-posta" checked={mail} onCheckedChange={setMail}>
 *       <Field label="Adres"><Input … /></Field>
 *     </SwitchRow>
 *   </SwitchList>
 */

type Icon = ComponentType<{ className?: string }>;

/** A titled card of `SwitchRow`s. */
export function SwitchList({
  title,
  description,
  className,
  children,
  ...props
}: Omit<ComponentProps<"section">, "title"> & { title?: ReactNode; description?: ReactNode }) {
  const id = useId();
  return (
    <section
      data-slot="switch-list"
      aria-labelledby={title ? id : undefined}
      className={cn("grid w-full min-w-0 gap-2", className)}
      {...props}
    >
      {title ? (
        <div className="px-1">
          <h3 id={id} className="font-semibold text-sm text-strong">
            {title}
          </h3>
          {description ? <p className="mt-0.5 text-muted-foreground text-sm">{description}</p> : null}
        </div>
      ) : null}
      <div className="card divide-y overflow-clip p-0">{children}</div>
    </section>
  );
}

/** One setting: a title, a line about it and a switch at the end. The whole row is the target. */
export function SwitchRow({
  title,
  description,
  icon: RowIcon,
  aside,
  checked,
  onCheckedChange,
  disabled = false,
  errorLabel: ownErrorLabel,
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "title"> & {
  title: ReactNode;
  description?: ReactNode;
  icon?: Icon;
  /** Before the switch: the current state in words, a badge. */
  aside?: ReactNode;
  checked: boolean;
  /** A returned promise is waited for; when it fails the switch turns back. */
  onCheckedChange: (checked: boolean) => unknown;
  disabled?: boolean;
  errorLabel?: string;
  /** What belongs to the setting, shown while it is on. */
  children?: ReactNode;
}) {
  const say = useKitWords();
  const errorLabel = ownErrorLabel ?? say("Kaydedilemedi. Yeniden deneyin.");
  const id = useId();
  // What the person asked for, while it is being saved.
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const turn = useRef(0);
  const on = wanted ?? checked;

  function change(next: boolean) {
    setFailed(false);
    const result = onCheckedChange(next);
    if (!(result instanceof Promise)) return;
    turn.current += 1;
    const mine = turn.current;
    const done = (ok: boolean) => {
      if (mine !== turn.current) return;
      setWanted(null);
      setFailed(!ok);
    };
    setWanted(next);
    result.then(
      () => done(true),
      () => done(false),
    );
  }

  return (
    <div data-slot="switch-row" data-on={on || undefined} className={cn("min-w-0", className)} {...props}>
      <label
        htmlFor={id}
        className="flex min-h-14 cursor-pointer select-none items-center gap-3 px-4 py-3 transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) has-[:disabled]:cursor-not-allowed has-[:disabled]:hover:bg-transparent md:pointer-fine:min-h-12 md:pointer-fine:py-2.5"
      >
        {RowIcon ? <RowIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" /> : null}
        <span className={cn("grid min-w-0 flex-1 gap-0.5", disabled && "opacity-60")}>
          <span id={`${id}-title`} className="font-medium text-sm text-strong leading-snug">
            {title}
          </span>
          {description ? (
            <span id={`${id}-description`} className="text-muted-foreground text-sm leading-snug">
              {description}
            </span>
          ) : null}
        </span>
        {aside ? <span className="shrink-0 text-muted-foreground text-sm">{aside}</span> : null}
        <Switch
          id={id}
          checked={on}
          pending={wanted !== null}
          disabled={disabled}
          onCheckedChange={change}
          aria-labelledby={`${id}-title`}
          aria-describedby={
            [failed && `${id}-error`, description && `${id}-description`].filter(Boolean).join(" ") ||
            undefined
          }
        />
      </label>
      {failed ? (
        <p id={`${id}-error`} role="alert" className="px-4 pb-3 text-destructive text-xs">
          {errorLabel}
        </p>
      ) : null}
      {on && children ? (
        <div data-slot="switch-row-content" className={cn("px-4 pb-4", RowIcon && "md:pl-12")}>
          {children}
        </div>
      ) : null}
    </div>
  );
}
