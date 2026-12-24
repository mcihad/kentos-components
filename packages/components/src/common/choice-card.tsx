import type { ComponentProps, ComponentType, ReactNode } from "react";
import { useId } from "react";
import { cn } from "../lib/utils";
import { Checkbox } from "../ui/checkbox";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Switch } from "../ui/switch";

/*
 * Choices that need a sentence of explanation, drawn as cards: a plan, a
 * notification channel, a retention policy. The whole card is the label, so
 * a tap anywhere toggles it; the selected card takes the brand border and
 * tint. The real control (checkbox, radio, switch) stays inside, so keyboard,
 * forms and screen readers work as with the bare control; the description is
 * wired up with aria-describedby.
 *
 *   <RadioCardGroup value={plan} onValueChange={setPlan} columns={3}>
 *     <RadioCard value="free" title="Ücretsiz" description="5 proje, 7 gün saklama" />
 *     <RadioCard value="team" title="Ekip" description="Sınırsız proje" aside="₺490/ay" />
 *   </RadioCardGroup>
 *
 * A choice that is quicker seen than read, such as a layout, gets a `picture`:
 * the card is then the picture with its title under it, and small enough for
 * four beside each other on a phone.
 */

type Icon = ComponentType<{ className?: string }>;

type CardText = {
  title: ReactNode;
  description?: ReactNode;
  /** A small icon tile before the text. */
  icon?: Icon;
  /** Text or a badge at the end of the title line (price, "Önerilen"). */
  aside?: ReactNode;
};

const cardClass = cn(
  "group/choice relative flex cursor-pointer items-start gap-3 rounded-lg border bg-(--surface-card) p-3.5 text-left transition-[border-color,background-color,box-shadow] duration-(--duration-fast)",
  "hover:border-(--border-strong) has-[:focus-visible]:shadow-(--focus-shadow)",
  "has-[[data-state=checked]]:border-(--border-brand) has-[[data-state=checked]]:bg-(--surface-brand-subtle)",
  "has-[[aria-invalid=true]]:border-(--input-border-invalid)",
  "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 has-[:disabled]:hover:border-(--border-default)",
);

function CardBody({
  title,
  description,
  icon: IconTile,
  aside,
  titleId,
  descriptionId,
}: CardText & {
  titleId: string;
  descriptionId: string;
}) {
  return (
    <>
      {IconTile ? (
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-md border bg-(--surface-muted) text-muted-foreground transition-colors duration-(--duration-fast) group-has-[[data-state=checked]]/choice:border-(--border-brand) group-has-[[data-state=checked]]/choice:text-(--text-brand) [&>svg]:size-4.5"
        >
          <IconTile />
        </span>
      ) : null}
      {/* A long word widens neither the card nor its column (`grid-cols-1`: at least nothing, not its longest word). */}
      <span className="grid min-w-0 flex-1 grid-cols-1 gap-0.5 break-words">
        {/* The aside goes under the title before a word of the title would break beside it. */}
        <span data-slot="choice-title" className="flex flex-wrap items-baseline gap-x-3">
          <span
            id={titleId}
            className="max-w-full flex-1 font-medium text-sm text-strong group-data-picture/choice:text-xs"
          >
            {title}
          </span>
          {aside ? <span className="max-w-full shrink-0 text-muted-foreground text-sm">{aside}</span> : null}
        </span>
        {description ? (
          <span id={descriptionId} className="text-muted-foreground text-sm leading-snug">
            {description}
          </span>
        ) : null}
      </span>
    </>
  );
}

/** A checkbox with a title and description, as a card. Group several in a grid. */
export function CheckboxCard({
  title,
  description,
  icon,
  aside,
  className,
  id,
  ...props
}: Omit<ComponentProps<typeof Checkbox>, "title"> & CardText) {
  const auto = useId();
  const controlId = id ?? auto;
  return (
    <label htmlFor={controlId} data-slot="checkbox-card" className={cn(cardClass, className)}>
      <Checkbox
        id={controlId}
        aria-labelledby={`${controlId}-title`}
        aria-describedby={description ? `${controlId}-desc` : undefined}
        className="mt-0.5"
        {...props}
      />
      <CardBody
        title={title}
        description={description}
        icon={icon}
        aside={aside}
        titleId={`${controlId}-title`}
        descriptionId={`${controlId}-desc`}
      />
    </label>
  );
}

/** A switch with a title and description; the switch sits at the end. For settings that apply at once. */
export function SwitchCard({
  title,
  description,
  icon,
  aside,
  className,
  id,
  ...props
}: Omit<ComponentProps<typeof Switch>, "title"> & CardText) {
  const auto = useId();
  const controlId = id ?? auto;
  return (
    <label htmlFor={controlId} data-slot="switch-card" className={cn(cardClass, "items-center", className)}>
      <CardBody
        title={title}
        description={description}
        icon={icon}
        aside={aside}
        titleId={`${controlId}-title`}
        descriptionId={`${controlId}-desc`}
      />
      <Switch
        id={controlId}
        aria-labelledby={`${controlId}-title`}
        aria-describedby={description ? `${controlId}-desc` : undefined}
        {...props}
      />
    </label>
  );
}

// Three never stand two and one: the last card would look like one that is left over. Cards with a picture are small
// and stand beside each other at every width.
const columnClass = {
  1: "",
  2: "@sm/cards:grid-cols-2 has-data-picture:grid-cols-2",
  3: "@xl/cards:grid-cols-3 has-data-picture:grid-cols-3",
  4: "@sm/cards:grid-cols-2 @3xl/cards:grid-cols-4 has-data-picture:grid-cols-4",
} as const;

/**
 * A radio group laid out as cards, `columns` of them side by side where the
 * group itself has the room (a drawer is narrow on a wide screen), stacked
 * where it has not; cards with a `picture` always stand side by side. Arrow
 * keys move between the cards.
 */
export function RadioCardGroup({
  columns = 1,
  className,
  children,
  ...props
}: ComponentProps<typeof RadioGroup> & { columns?: 1 | 2 | 3 | 4 }) {
  return (
    <RadioGroup
      data-slot="radio-card-group"
      className={cn("@container/cards block w-full min-w-0", className)}
      {...props}
    >
      <div
        data-slot="radio-card-grid"
        className={cn("grid gap-2.5 has-data-picture:gap-1.5", columnClass[columns])}
      >
        {children}
      </div>
    </RadioGroup>
  );
}

// The picture fills the card and its title stands centred under it. A dot would cover a picture this small, so the radio
// button lies unseen over the card, and the chosen card has a line of twice the width: more than a colour tells it.
const pictureCardClass = cn(
  "flex-col items-stretch gap-1 p-1 pb-1.5 text-center",
  "has-[[data-state=checked]]:outline-1 has-[[data-state=checked]]:outline-(--border-brand)",
  // Four of them on a phone leave little room for a word: it takes the padding too before it breaks.
  "[&_[data-slot=choice-title]]:-mx-1",
);
const pictureRadioClass = "pointer-events-none absolute inset-0 size-full rounded-[inherit] opacity-0";

/** One card of a RadioCardGroup. */
export function RadioCard({
  title,
  description,
  icon,
  aside,
  picture,
  className,
  id,
  ...props
}: Omit<ComponentProps<typeof RadioGroupItem>, "title"> &
  CardText & {
    /** What the choice looks like, above a short title. It takes the colour of the text (`currentColor`). */
    picture?: ReactNode;
  }) {
  const auto = useId();
  const controlId = id ?? auto;
  return (
    <label
      htmlFor={controlId}
      data-slot="radio-card"
      data-picture={picture ? "" : undefined}
      className={cn(cardClass, picture && pictureCardClass, className)}
    >
      {picture ? (
        <span
          aria-hidden
          data-slot="radio-card-picture"
          className="grid w-full overflow-hidden rounded-md bg-(--surface-muted) p-1.5 text-muted-foreground transition-colors duration-(--duration-fast) group-has-[[data-state=checked]]/choice:text-(--text-brand)"
        >
          {picture}
        </span>
      ) : null}
      <RadioGroupItem
        id={controlId}
        aria-labelledby={`${controlId}-title`}
        aria-describedby={description ? `${controlId}-desc` : undefined}
        className={picture ? pictureRadioClass : "mt-0.5"}
        {...props}
      />
      <CardBody
        title={title}
        description={description}
        icon={icon}
        aside={aside}
        titleId={`${controlId}-title`}
        descriptionId={`${controlId}-desc`}
      />
    </label>
  );
}
