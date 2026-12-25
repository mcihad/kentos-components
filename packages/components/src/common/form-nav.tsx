import { CheckIcon } from "lucide-react";
import { type ComponentProps, type KeyboardEvent, useId, useState } from "react";
import { type FormSectionSummary, fieldPlace, useFormLayout } from "../lib/form-layout";
import { matchesQuery } from "../lib/search";
import { cn } from "../lib/utils";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { SearchInput } from "./input-group";

/*
 * The way around a long form: its sections with what is left in each, and a
 * search over every field's label. FormLayout shows it beside the form (nav)
 * and, where there is no room, in the sheet FormActions opens.
 */

/** How a section stands, at the end of its row: errors, all done, or how many required fields are filled. */
export function FormSectionState({
  errors,
  required,
  filled,
  complete,
  errorLabel = (n) => `${n} hata`,
  completeLabel = "Tamamlandı",
  progressLabel = (done, all) => `Zorunlu ${all} alanın ${done} tanesi dolu`,
}: Pick<FormSectionSummary, "errors" | "required" | "filled" | "complete"> & {
  errorLabel?: (count: number) => string;
  completeLabel?: string;
  progressLabel?: (filled: number, required: number) => string;
}) {
  if (errors > 0) {
    return (
      <Badge variant="danger" size="sm">
        {errorLabel(errors)}
      </Badge>
    );
  }
  if (complete) {
    return (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-(--status-success-bg) text-(--status-success-fg)">
        <CheckIcon aria-hidden className="size-3.5" />
        <span className="sr-only">{completeLabel}</span>
      </span>
    );
  }
  if (required === 0) return null;
  return (
    <span className="tabular shrink-0 text-muted-foreground text-xs">
      <span aria-hidden>
        {filled}/{required}
      </span>
      <span className="sr-only">{progressLabel(filled, required)}</span>
    </span>
  );
}

// The rows of the panel, for the arrow keys.
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-form-nav-row]")];
  if (!rows.length) return;
  event.preventDefault();
  const at = rows.indexOf(document.activeElement as HTMLElement);
  const to = event.key === "ArrowDown" ? Math.min(rows.length - 1, at + 1) : at - 1;
  if (to >= 0) rows[to]?.focus();
  else event.currentTarget.querySelector("input")?.focus();
}

const rowClass =
  "relative flex min-h-10 w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) md:min-h-[max(var(--control-h-sm),2rem)] md:pointer-coarse:min-h-10";

/**
 * A form's sections and the search over its fields; inside a FormLayout.
 * Choosing a section scrolls to it, choosing a field focuses it.
 */
export function FormNav({
  label = "Form bölümleri",
  searchable = true,
  searchLabel = "Alan ara",
  emptyLabel = "Bu adla bir alan yok.",
  progressTitle = "Zorunlu alanlar",
  onNavigate,
  className,
  ...props
}: ComponentProps<"nav"> & {
  /** Accessible name of the menu. */
  label?: string;
  /** A field search above the sections. */
  searchable?: boolean;
  searchLabel?: string;
  /** Shown when no field's label matches. */
  emptyLabel?: string;
  /** Above the bar that shows how many required fields are filled. */
  progressTitle?: string;
  /** Called with the choice before the form moves to it (a sheet closes itself here). */
  onNavigate?: (go: () => void) => void;
}) {
  const form = useFormLayout();
  const [query, setQuery] = useState("");
  const title = useId();
  if (!form) return null;

  const visit = (go: () => void) => {
    setQuery("");
    if (onNavigate) onNavigate(go);
    else go();
  };
  const searching = query.trim() !== "";
  const found = searching
    ? form.fields.filter((f) => matchesQuery(query, f.label, [fieldPlace(form, f)]))
    : [];

  return (
    <nav
      aria-label={label}
      data-slot="form-nav"
      onKeyDown={moveFocus}
      className={cn("flex min-h-0 flex-col gap-3", className)}
      {...props}
    >
      {searchable ? (
        <SearchInput
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={query}
          onValueChange={setQuery}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            // Not the form's Enter.
            event.preventDefault();
            const first = found[0];
            if (first) visit(() => form.goToField(first.id));
          }}
        />
      ) : null}
      {form.required > 0 && !searching ? (
        <div className="grid gap-1.5 px-3">
          <p id={title} className="flex justify-between gap-2 text-muted-foreground text-xs">
            {progressTitle}
            <span className="tabular">
              {form.filled}/{form.required}
            </span>
          </p>
          <Progress
            aria-labelledby={title}
            value={(form.filled / form.required) * 100}
            className="h-1"
            indicatorClassName={cn(form.filled === form.required && "bg-(--status-success-fg)")}
          />
        </div>
      ) : null}
      <ul className="relative -mx-1 grid min-h-0 content-start overflow-y-auto overscroll-contain px-1 py-1">
        {searching
          ? found.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  data-form-nav-row
                  className={rowClass}
                  onClick={() => visit(() => form.goToField(f.id))}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-foreground">{f.label}</span>
                    <span className="block truncate text-muted-foreground text-xs">
                      {fieldPlace(form, f)}
                    </span>
                  </span>
                  {f.error ? <span className="size-2 shrink-0 rounded-full bg-(--danger-bg)" /> : null}
                </button>
              </li>
            ))
          : form.sections.map((s) => {
              const current = s.id === form.active;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    data-form-nav-row
                    aria-current={current ? "true" : undefined}
                    className={cn(
                      rowClass,
                      current
                        ? "bg-brand-subtle font-medium text-brand-ink hover:bg-brand-subtle"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => visit(() => form.goToSection(s.id))}
                  >
                    <span className="min-w-0 flex-1 truncate">{s.title}</span>
                    <FormSectionState {...s} />
                  </button>
                </li>
              );
            })}
        {searching && found.length === 0 ? (
          <li className="px-3 py-2 text-muted-foreground text-sm">{emptyLabel}</li>
        ) : null}
      </ul>
    </nav>
  );
}
