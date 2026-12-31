/*
 * The arithmetic of a sheet (common/sheet-table): which headings stand over which columns, where the columns that stay in
 * place begin, and which of thousands of rows are in view.
 */

/** What the layout asks of a column. */
export type SheetPlace = { group?: string; width: number; pinned?: boolean; grows?: boolean };

/** A heading: over one column in both rows of the head, or over neighbours that have it in common. */
export type SheetHeading = { from: number; span: number; group?: string };

/** The headings of the first row. Without a `group` in it a heading reaches down over both rows. */
export function sheetHeadings(columns: readonly SheetPlace[]): SheetHeading[] {
  const headings: SheetHeading[] = [];
  columns.forEach(({ group, pinned = false }, at) => {
    const last = headings.at(-1);
    // A group that begins among the columns that stay and goes on among the others would slide apart.
    if (last && group !== undefined && last.group === group && (columns[at - 1]?.pinned ?? false) === pinned)
      last.span += 1;
    else headings.push({ from: at, span: 1, group });
  });
  return headings;
}

/** How far from the left edge each pinned column stands, or nothing for a column that slides. Only the first ones can stay. */
export function pinnedOffsets(columns: readonly SheetPlace[]): (number | undefined)[] {
  let left: number | undefined = 0;
  return columns.map(({ width, pinned }) => {
    if (!pinned || left === undefined) {
      left = undefined;
      return undefined;
    }
    const own = left;
    left += width;
    return own;
  });
}

/** The columns that stay leave more than half of the view to those that slide. */
const mostForPinned = 0.45;

/** In a wide view a name gets at most so many times its width, so the numbers stay near it. */
const widestName = 1.75;

/** How the columns of a sheet stand in a view. */
export type SheetPlaces = {
  widths: number[];
  /** How far from the left edge each column stays, or nothing for one that slides. */
  lefts: (number | undefined)[];
  /** So much slides away before a column stops at the edge. */
  slides: number;
  /** How far the view is scrolled at the beginning. */
  start: number;
  /** The names have less room than their column asks for, so each gets a second line. */
  wraps: boolean;
};

/**
 * How the columns stand in a view of `room` pixels. Where the pinned ones would take the room of the others, only the one that
 * grows stays, the name of a row after its codes: the codes slide away, it stops at the edge, and it is no wider than what the
 * pinned ones may take together. Where the codes alone fill the view, such as on a phone, it begins with the name. A view with
 * more room than the columns need gives a part of it to the name and the rest to the columns beside it.
 */
export function sheetPlaces(columns: readonly SheetPlace[], room: number): SheetPlaces {
  const widths = columns.map(({ width }) => width);
  const offsets = pinnedOffsets(columns);
  const pinned = offsets.findLastIndex((left) => left !== undefined);
  const most = Math.floor(room * mostForPinned);
  const extra = room - add(widths);
  if (room === 0 || extra >= 0 || add(widths.slice(0, pinned + 1)) <= most)
    return {
      widths: room > 0 && extra > 0 ? spread(columns, widths, extra) : widths,
      lefts: offsets,
      slides: 0,
      start: 0,
      wraps: false,
    };
  const name = columns.findIndex(({ grows }, at) => grows && offsets[at] !== undefined);
  const slides = add(widths.slice(0, Math.max(name, 0)));
  const own = Math.min(widths[name] ?? 0, most);
  return {
    widths: widths.map((width, at) => (at === name ? own : width)),
    lefts: columns.map((_, at) => (at === name ? 0 : undefined)),
    slides,
    start: slides + own > room ? slides : 0,
    wraps: own < (widths[name] ?? 0),
  };
}

/** Gives the room that is left to the name, up to its largest width, and to the columns that slide. */
function spread(columns: readonly SheetPlace[], widths: readonly number[], extra: number): number[] {
  const name = columns.findIndex(({ grows }) => grows);
  const others = columns.flatMap(({ pinned }, at) => (at === name || pinned ? [] : [at]));
  const wanted = Math.round((widths[name] ?? 0) * (widestName - 1));
  const own = name < 0 ? 0 : others.length === 0 ? extra : Math.min(extra, wanted);
  const each = others.length === 0 ? 0 : Math.floor((extra - own) / others.length);
  const rest = extra - own - each * others.length;
  return widths.map((width, at) => {
    if (at === name) return width + own;
    if (!others.includes(at)) return width;
    return width + each + (at === others.at(-1) ? rest : 0);
  });
}

const add = (widths: readonly number[]) => widths.reduce((sum, width) => sum + width, 0);

/** The rows from `from` up to but without `to`, with a few more above and below, so quick scrolling shows no gap. */
export function rowsInView({
  top,
  height,
  rowHeight,
  count,
  overscan = 12,
}: {
  /** How far the box is scrolled, in pixels. */
  top: number;
  height: number;
  rowHeight: number;
  count: number;
  overscan?: number;
}): { from: number; to: number } {
  const first = Math.floor(top / rowHeight);
  const from = Math.max(0, Math.min(first, count) - overscan);
  return { from, to: Math.min(count, first + Math.ceil(height / rowHeight) + overscan) };
}
