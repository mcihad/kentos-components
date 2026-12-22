import { type KeyboardEvent, useRef, useState } from "react";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";

/*
 * How many columns and rows a new table has, picked from a picture of it: the
 * pointer goes to the last cell, a press takes the size. One tab stop; the
 * arrow keys make the table larger and smaller, Enter takes it.
 *
 *   <GridSizePicker label="Tablonun boyutu" onPick={({ rows, columns }) => insertTable(rows, columns)} />
 */

export type GridSize = { rows: number; columns: number };

/** A picture of empty cells, in which the size of a table is pointed at. */
export function GridSizePicker({
  onPick,
  label,
  maxRows = 8,
  maxColumns = 8,
  start = { rows: 2, columns: 3 },
  describe: ownDescribe,
  className,
}: {
  onPick: (size: GridSize) => void;
  /** Accessible name of the picture. */
  label: string;
  maxRows?: number;
  maxColumns?: number;
  /** The size it shows before anything is pointed at. */
  start?: GridSize;
  /** The size in words, under the picture and for a screen reader. */
  describe?: (size: GridSize) => string;
  className?: string;
}) {
  const say = useKitWords();
  const describe =
    ownDescribe ?? (({ rows, columns }: GridSize) => say("{0} sütun, {1} satır", columns, rows));
  const [size, setSize] = useState(start);
  const box = useRef<HTMLDivElement>(null);
  const cells = Array.from({ length: maxRows * maxColumns }, (_, index) => ({
    row: Math.floor(index / maxColumns) + 1,
    column: (index % maxColumns) + 1,
  }));

  const go = (rows: number, columns: number) => {
    const next = {
      rows: Math.min(maxRows, Math.max(1, rows)),
      columns: Math.min(maxColumns, Math.max(1, columns)),
    };
    setSize(next);
    box.current?.querySelector<HTMLElement>(`[data-cell="${next.rows}-${next.columns}"]`)?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const [down, across] =
      e.key === "ArrowUp"
        ? [-1, 0]
        : e.key === "ArrowDown"
          ? [1, 0]
          : e.key === "ArrowLeft"
            ? [0, -1]
            : e.key === "ArrowRight"
              ? [0, 1]
              : [0, 0];
    if (!down && !across) return;
    e.preventDefault();
    go(size.rows + down, size.columns + across);
  };

  return (
    <div data-slot="grid-size-picker" className={cn("grid w-fit gap-2", className)}>
      {/* biome-ignore lint/a11y/useSemanticElements: a <fieldset> would name a group of a form. */}
      <div
        ref={box}
        role="group"
        aria-label={label}
        onKeyDown={onKeyDown}
        style={{ gridTemplateColumns: `repeat(${maxColumns}, auto)` }}
        className="-m-0.5 grid"
      >
        {cells.map(({ row, column }) => {
          const inside = row <= size.rows && column <= size.columns;
          const here = row === size.rows && column === size.columns;
          return (
            <button
              key={`${row}-${column}`}
              type="button"
              data-cell={`${row}-${column}`}
              aria-label={describe({ rows: row, columns: column })}
              tabIndex={here ? 0 : -1}
              onPointerEnter={(e) => e.pointerType !== "touch" && setSize({ rows: row, columns: column })}
              onClick={() => onPick({ rows: row, columns: column })}
              className="group/cell cursor-pointer p-0.5 outline-none"
            >
              <span
                className={cn(
                  "block size-9 rounded-xs border transition-colors duration-(--duration-fast) group-focus-visible/cell:shadow-(--focus-shadow) md:size-5",
                  inside
                    ? "border-(--border-brand) bg-(--surface-brand-subtle)"
                    : "border-(--border-default) bg-(--surface-card)",
                )}
              />
            </button>
          );
        })}
      </div>
      <p aria-hidden className="tabular text-center font-medium text-sm">
        {describe(size)}
      </p>
    </div>
  );
}
