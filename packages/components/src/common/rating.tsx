import { AngryIcon, FrownIcon, LaughIcon, MehIcon, SmileIcon, StarIcon } from "lucide-react";
import { type ComponentProps, useId, useState } from "react";
import { formatNumber } from "../lib/format";
import { clampNumber } from "../lib/range";
import { cn } from "../lib/utils";

/*
 * How good something was: stars, or five faces for a survey of citizens.
 * Native radio buttons, so arrow keys work; without `onValueChange` it shows
 * a result, halves and thirds included.
 *
 *   <Rating label="Hizmetten memnun kaldınız mı?" value={score} onValueChange={setScore} />
 *   <Rating label="Memnuniyet" value={4.3} count={128} />
 */

const faces = [
  { icon: AngryIcon, tone: "bg-(--status-danger-bg) text-(--status-danger-fg)" },
  { icon: FrownIcon, tone: "bg-(--status-warning-bg) text-(--status-warning-fg)" },
  { icon: MehIcon, tone: "bg-(--status-neutral-bg) text-(--status-neutral-fg)" },
  { icon: SmileIcon, tone: "bg-(--status-success-bg) text-(--status-success-fg)" },
  { icon: LaughIcon, tone: "bg-(--status-success-bg) text-(--status-success-fg)" },
];

const fiveLabels = ["Çok kötü", "Kötü", "Orta", "İyi", "Çok iyi"];

const sizes = {
  sm: "[--rating:1rem]",
  default: "[--rating:1.5rem]",
  lg: "[--rating:2rem]",
} as const;

const filled = "fill-(--rating-star) text-(--status-warning-solid)";
const empty = "fill-transparent text-(--text-subtle)";

/** A score to give, or the score that was given. */
export function Rating({
  value,
  onValueChange,
  label,
  max = 5,
  shape = "star",
  labels = max === 5 ? fiveLabels : undefined,
  showLabel = false,
  count,
  clearable = false,
  size = "default",
  disabled = false,
  name,
  required,
  className,
  ...props
}: Omit<ComponentProps<"fieldset">, "children" | "onChange"> & {
  /** 1 to `max`; null while nothing is given. A result may be a fraction. */
  value: number | null;
  /** Without it the rating is only shown. */
  onValueChange?: (value: number | null) => void;
  /** Accessible name: what is rated. */
  label: string;
  /** Number of stars. */
  max?: number;
  /** `"face"`: five faces, from angry to laughing. */
  shape?: "star" | "face";
  /** A word for each score, from the lowest. */
  labels?: readonly string[];
  /** Writes the word of the score beside it. */
  showLabel?: boolean;
  /** How many people gave a score, shown with a result. */
  count?: number;
  /** Pressing the given score again (or Delete) takes it back. */
  clearable?: boolean;
  size?: keyof typeof sizes;
  /** Name of the radio buttons in a form. */
  name?: string;
  required?: boolean;
}) {
  const auto = useId();
  const [hover, setHover] = useState<number | null>(null);
  const scale = shape === "face" ? 5 : max;
  const scores = Array.from({ length: scale }, (_, i) => i + 1);

  if (!onValueChange) {
    const score = value === null ? null : clampNumber(value, 0, scale);
    const voted = count === undefined ? "" : ` (${formatNumber(count)} oy)`;
    const Face = score === null ? null : faces[clampNumber(Math.round(score), 1, 5) - 1];
    return (
      <span
        role="img"
        aria-label={`${label}: ${score === null ? "puan yok" : `${scale} üzerinden ${formatNumber(score)}${voted}`}`}
        data-slot="rating"
        id={props.id}
        className={cn("inline-flex items-center gap-1.5 text-sm", sizes[size], className)}
      >
        {shape === "face" ? (
          Face ? (
            <span className={cn("grid place-items-center rounded-full p-1", Face.tone)}>
              <Face.icon className="size-(--rating)" />
            </span>
          ) : null
        ) : (
          <span className="relative flex w-fit gap-0.5">
            {scores.map((n) => (
              <StarIcon key={n} className={cn("size-(--rating)", empty)} />
            ))}
            <span
              className="absolute inset-y-0 left-0 flex gap-0.5 overflow-hidden"
              style={{ width: `${((score ?? 0) / scale) * 100}%` }}
            >
              {scores.map((n) => (
                <StarIcon key={n} className={cn("size-(--rating) shrink-0", filled)} />
              ))}
            </span>
          </span>
        )}
        <span className="font-medium text-foreground tabular">
          {score === null ? "–" : formatNumber(score)}
        </span>
        {count === undefined ? null : (
          <span className="text-muted-foreground tabular">({formatNumber(count)})</span>
        )}
      </span>
    );
  }

  const shown = hover ?? value;
  const word = shown === null ? undefined : labels?.[shown - 1];
  return (
    <div
      data-slot="rating"
      className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", sizes[size], className)}
    >
      <fieldset
        // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: ARIA in HTML allows it, and only a radiogroup may be invalid or required.
        role="radiogroup"
        aria-label={label}
        aria-required={required || undefined}
        disabled={disabled}
        {...props}
        onPointerLeave={() => setHover(null)}
        className={cn(
          "grid min-w-0 max-w-full disabled:cursor-not-allowed disabled:opacity-60 md:pointer-fine:-ml-1 md:pointer-fine:flex",
          // The first star stands under its label, not its hit area.
          scale <= 5 && "ml-[calc((var(--rating)-2.75rem)/2)]",
          shape === "face" && "ml-0 md:pointer-fine:ml-0",
        )}
        // Cells of a finger's size, narrower where that many do not fit.
        style={{ gridTemplateColumns: `repeat(${scale}, minmax(0, 2.75rem))` }}
      >
        {scores.map((n) => {
          const on = shape === "face" ? shown === n : shown !== null && n <= shown;
          const face = shape === "face" ? faces[n - 1] : undefined;
          const Icon = face?.icon ?? StarIcon;
          return (
            <label
              key={n}
              title={labels?.[n - 1]}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse" && !disabled) setHover(n);
              }}
              className={cn(
                "relative grid h-11 min-w-0 cursor-pointer place-items-center rounded-md has-[:focus-visible]:shadow-(--focus-shadow) md:pointer-fine:h-auto md:pointer-fine:p-1",
                disabled && "cursor-not-allowed",
              )}
            >
              <input
                type="radio"
                name={name ?? auto}
                value={n}
                aria-label={labels?.[n - 1] ? `${n}: ${labels[n - 1]}` : String(n)}
                checked={value === n}
                required={required}
                onChange={() => onValueChange(n)}
                onClick={() => {
                  // The score of before the press: pressed again, it is taken back.
                  if (clearable && value === n) {
                    setHover(null);
                    onValueChange(null);
                  }
                }}
                onKeyDown={(event) => {
                  if (clearable && (event.key === "Delete" || event.key === "Backspace")) onValueChange(null);
                }}
                className="sr-only"
              />
              <span
                className={cn(
                  "grid place-items-center rounded-full transition-[background-color,color,scale] duration-(--duration-fast)",
                  face && "p-1",
                  face && (on ? cn("scale-110", face.tone) : "text-muted-foreground"),
                )}
              >
                <Icon
                  aria-hidden
                  className={cn(
                    "size-(--rating) transition-colors duration-(--duration-fast)",
                    !face && (on ? filled : empty),
                  )}
                />
              </span>
            </label>
          );
        })}
      </fieldset>
      {showLabel ? (
        <span aria-hidden className="min-h-5 text-muted-foreground text-sm">
          {word}
        </span>
      ) : null}
    </div>
  );
}
