import { CopyIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { type ComponentProps, type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { CheckField, Field } from "./field";

/*
 * Records typed in one after another inside a form: shareholders, the flats
 * of a building, the lines of a bill. Where there is room it is a table whose
 * cells are the fields; on phones every record is a card with its labels.
 *
 *   <FormRows
 *     label="Hissedarlar"
 *     rows={owners}
 *     rowKey={(o) => o.id}
 *     columns={[
 *       { id: "ad", header: "Ad soyad", width: "2fr", required: true,
 *         cell: (o, i) => <Input value={o.ad} onChange={(e) => set(i, { ad: e.target.value })} /> },
 *       { id: "hisse", header: "Hisse", width: "7rem", short: true, cell: … },
 *     ]}
 *     onAdd={add}
 *     onRemove={remove}
 *     addLabel="Hissedar ekle"
 *   />
 */

/** A column of `FormRows`: one field of every record. */
export type FormRowsColumn<T> = {
  id: string;
  /** Column heading, and the field's label on phones. */
  header: ReactNode;
  /** Width in the table, a grid track: `"2fr"`, `"7rem"` (default `"1fr"`). */
  width?: string;
  /** The control. An only-child control is labelled by itself, as in `Field`. */
  cell: (row: T, index: number) => ReactNode;
  error?: (row: T, index: number) => string | undefined;
  required?: boolean;
  /** A short value: on phones two short fields share a row. */
  short?: boolean;
  /** The control is a check box or switch. */
  check?: boolean;
  /** The heading stands over what the control shows: `"end"` for amounts, which stand at the right of their column. */
  align?: "start" | "end";
  /** Under the column in the table, under the cards on phones: a total. */
  footer?: ReactNode;
};

/** Repeating records of a form: a table of fields on desktop, cards on phones. */
export function FormRows<T>({
  label,
  rows,
  rowKey,
  columns,
  onAdd,
  onRemove,
  onDuplicate,
  addLabel = "Satır ekle",
  removeLabel = "Satırı sil",
  duplicateLabel = "Satırı çoğalt",
  firstNumber = 1,
  rowTitle = (_row, index) => `${index + firstNumber}. satır`,
  emptyLabel = "Henüz satır yok.",
  minRows = 0,
  maxRows,
  disabled = false,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  /** What the rows are ("Hissedarlar"): the accessible name. */
  label: string;
  rows: readonly T[];
  rowKey: (row: T, index: number) => string | number;
  columns: readonly FormRowsColumn<T>[];
  /** Adds an empty record at the end; without it the button is not shown. */
  onAdd?: () => void;
  onRemove?: (index: number) => void;
  onDuplicate?: (index: number) => void;
  addLabel?: string;
  removeLabel?: string;
  duplicateLabel?: string;
  /** The number of the first record, for rows that go on with a list, such as the articles after the third one. */
  firstNumber?: number;
  /** Names a record: the heading of its card, and for screen readers. */
  rowTitle?: (row: T, index: number) => string;
  emptyLabel?: ReactNode;
  /** Records that cannot be removed below this number. */
  minRows?: number;
  /** No more than this many records. */
  maxRows?: number;
  disabled?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const target = useRef<number | "add" | null>(null);

  // A new record takes the focus; after a removal the next one, or the add button.
  useEffect(() => {
    const at = target.current;
    if (at === null) return;
    target.current = null;
    const row = at === "add" ? null : root.current?.querySelectorAll("[data-slot='form-rows-row']")[at];
    const control = row?.querySelector<HTMLElement>(
      "[data-slot='field-control'] :is(input, textarea, select, button)",
    );
    (control ?? add.current)?.focus();
  });

  const buttons = (onRemove ? 1 : 0) + (onDuplicate ? 1 : 0);
  const tracks = [
    "2.75rem",
    ...columns.map((c) => (!c.width || /fr$/.test(c.width) ? `minmax(0,${c.width ?? "1fr"})` : c.width)),
    ...(buttons ? [buttons > 1 ? "5.25rem" : "3rem"] : []),
  ].join(" ");
  const totals = columns.some((c) => c.footer !== undefined);
  const removable = rows.length > minRows && !disabled;
  const full = maxRows !== undefined && rows.length >= maxRows;

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a query container everywhere.
    <div
      ref={root}
      role="group"
      aria-label={label}
      data-slot="form-rows"
      style={{ "--form-rows-columns": tracks } as CSSProperties}
      className={cn("@container min-w-0", className)}
      {...props}
    >
      <div className="overflow-clip rounded-lg border bg-card">
        <div
          aria-hidden
          className="form-rows-row hidden border-(--table-head-rule) border-b bg-(--table-header-bg) font-semibold text-(--table-head-fg) text-xs @min-[44rem]:grid"
        >
          <span />
          {columns.map((c) => (
            <span
              key={c.id}
              className={cn(
                "min-w-0 truncate py-2 pl-3",
                c.align === "end" ? "pr-[11px] text-end" : "pr-2.5",
              )}
            >
              {c.header}
              {c.required ? <span className="text-destructive"> *</span> : null}
            </span>
          ))}
          {buttons ? <span /> : null}
        </div>
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-muted-foreground text-sm">{emptyLabel}</p>
        ) : (
          <div className="divide-y">
            {rows.map((row, index) => (
              // biome-ignore lint/a11y/useSemanticElements: a grid row; a fieldset does not lay out as one everywhere.
              <div
                key={rowKey(row, index)}
                role="group"
                aria-label={rowTitle(row, index)}
                data-slot="form-rows-row"
                className="form-rows-row p-3 @min-[44rem]:p-0"
              >
                <div className="flex items-center justify-between gap-2 @min-[44rem]:h-[calc(var(--control-h-md)+2px)] @min-[44rem]:justify-center">
                  <span className="min-w-0 truncate font-medium text-sm text-strong @min-[44rem]:hidden">
                    {rowTitle(row, index)}
                  </span>
                  <span
                    aria-hidden
                    className="tabular hidden text-muted-foreground text-xs @min-[44rem]:inline"
                  >
                    {index + firstNumber}
                  </span>
                  <span className="-my-1 flex gap-1 @min-[44rem]:hidden">
                    <RowButtons
                      onDuplicate={onDuplicate && !full && !disabled ? () => onDuplicate(index) : undefined}
                      onRemove={removable && onRemove ? () => remove(index) : undefined}
                      labels={{ duplicateLabel, removeLabel }}
                      name={rowTitle(row, index)}
                    />
                  </span>
                </div>
                {columns.map((c) => {
                  const Cell = c.check ? CheckField : Field;
                  return (
                    <Cell
                      key={c.id}
                      label={c.header}
                      required={c.required}
                      short={c.short}
                      error={c.error?.(row, index)}
                    >
                      {c.cell(row, index)}
                    </Cell>
                  );
                })}
                {buttons ? (
                  <div className="hidden items-start justify-center gap-0.5 border-l @min-[44rem]:flex">
                    <span className="flex h-[calc(var(--control-h-md)+2px)] items-center gap-0.5">
                      <RowButtons
                        onDuplicate={onDuplicate && !full && !disabled ? () => onDuplicate(index) : undefined}
                        onRemove={removable && onRemove ? () => remove(index) : undefined}
                        labels={{ duplicateLabel, removeLabel }}
                        name={rowTitle(row, index)}
                      />
                    </span>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
        {totals && rows.length > 0 ? (
          <div
            data-slot="form-rows-footer"
            className="form-rows-row border-t bg-(--surface-muted)/60 p-3 text-sm @min-[44rem]:p-0"
          >
            <span className="hidden @min-[44rem]:block" />
            {columns.map((c) =>
              c.footer === undefined ? (
                <span key={c.id} className="hidden @min-[44rem]:block" />
              ) : (
                <span
                  key={c.id}
                  className="tabular flex items-baseline justify-between gap-3 font-medium text-strong @min-[44rem]:block @min-[44rem]:py-2 @min-[44rem]:pr-2.5 @min-[44rem]:pl-3"
                >
                  <span className="font-normal text-muted-foreground @min-[44rem]:hidden">{c.header}</span>
                  {c.footer}
                </span>
              ),
            )}
          </div>
        ) : null}
      </div>
      {onAdd ? (
        <Button
          ref={add}
          type="button"
          variant="outline"
          className="mt-3 w-full border-dashed @md:w-auto"
          disabled={disabled || full}
          onClick={() => {
            target.current = rows.length;
            onAdd();
          }}
        >
          <PlusIcon aria-hidden />
          {addLabel}
        </Button>
      ) : null}
    </div>
  );

  function remove(index: number) {
    target.current = rows.length === 1 ? "add" : Math.min(index, rows.length - 2);
    onRemove?.(index);
  }
}

function RowButtons({
  onDuplicate,
  onRemove,
  labels,
  name,
}: {
  onDuplicate?: () => void;
  onRemove?: () => void;
  labels: { duplicateLabel: string; removeLabel: string };
  name: string;
}) {
  return (
    <>
      {onDuplicate ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`${labels.duplicateLabel}: ${name}`}
          onClick={onDuplicate}
        >
          <CopyIcon />
        </Button>
      ) : null}
      {onRemove ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:text-destructive"
          aria-label={`${labels.removeLabel}: ${name}`}
          onClick={onRemove}
        >
          <Trash2Icon />
        </Button>
      ) : null}
    </>
  );
}
