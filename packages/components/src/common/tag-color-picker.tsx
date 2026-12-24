import { CheckIcon } from "lucide-react";
import { type ComponentProps, useId } from "react";
import { type TagColor, tagColorNames, tagColors } from "../lib/tag-color";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Badge } from "../ui/badge";

/*
 * The colour of a tag, in the form where people define one: every colour with its name, drawn as the tag will be.
 * Native radio buttons, so arrow keys move the choice and Tab leaves it. The value is the colour's name, for `TagBadge`;
 * any colour at all, as a map layer has one, is a ColorPicker.
 *
 *   <Field label="Renk" group>
 *     <TagColorPicker value={color} onValueChange={setColor} />
 *   </Field>
 */

/** The ten colours of tags as radio buttons with their names. */
export function TagColorPicker({
  value,
  onValueChange,
  colors = tagColors,
  label,
  name,
  required = false,
  disabled = false,
  className,
  ...props
}: Omit<ComponentProps<"fieldset">, "children" | "onChange"> & {
  /** Null while nothing is chosen. */
  value: TagColor | null;
  onValueChange: (value: TagColor) => void;
  /** Only some of the colours. */
  colors?: readonly TagColor[];
  /** Accessible name of the group: "Renk". */
  label?: string;
  /** Name of the radio buttons in a form. */
  name?: string;
  required?: boolean;
}) {
  const say = useKitWords();
  const auto = useId();
  return (
    <fieldset
      // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: ARIA in HTML allows it, and only a radiogroup may be invalid or required.
      role="radiogroup"
      data-slot="tag-color-picker"
      aria-label={label ?? say("Renk")}
      aria-required={required || undefined}
      disabled={disabled}
      className={cn("flex w-full min-w-0 flex-wrap gap-2", className)}
      {...props}
    >
      {colors.map((color) => (
        <Badge
          key={color}
          asChild
          tagColor={color}
          className={cn(
            "relative h-[max(var(--control-h-sm),2.25rem)] cursor-pointer select-none gap-1.5 pr-3.5 pl-2.5 text-sm hover:[--tag-mix:var(--tag-fill-hover)] md:h-(--control-h-sm)",
            "has-[:checked]:border-current has-[:checked]:shadow-[inset_0_0_0_1px_currentColor] has-[:focus-visible]:shadow-(--focus-shadow)",
            "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
          )}
        >
          <label>
            <input
              type="radio"
              name={name ?? auto}
              value={color}
              checked={value === color}
              required={required}
              onChange={() => onValueChange(color)}
              className="sr-only"
            />
            <span aria-hidden className="grid size-4 shrink-0 place-items-center">
              {value === color ? (
                <CheckIcon className="size-4" />
              ) : (
                <span className="size-2.5 rounded-full bg-(--tag-tone) forced-color-adjust-none" />
              )}
            </span>
            {say(tagColorNames[color])}
          </label>
        </Badge>
      ))}
    </fieldset>
  );
}
