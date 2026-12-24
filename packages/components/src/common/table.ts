// Table styling of the KentOS design system. The header is a quiet band of
// labels: a light fill, sentence-case text in a muted colour, a rule under
// it that is firmer than the hairlines between rows. Body rows follow the
// density (--row-h) with a quiet hover. Every cell keeps the 16px inset of
// the table's toolbar and footer, so labels, values and controls line up.
export const theadClass = "border-(--border-default) border-b bg-(--table-header-bg) text-left";
export const thClass = "h-9 whitespace-nowrap px-4 align-middle font-medium text-muted-foreground text-xs";
export const trClass =
  "h-(--row-h) transition-colors duration-(--duration-fast) hover:bg-(--table-row-hover)";
// The room above and below is 0.5rem, or less where the row would grow: a badge or a small picture, up to 1.5rem, leaves
// it at --row-h like a line of text, at every density.
export const tdClass = "px-4 [--cell-y:min(0.5rem,calc((var(--row-h)-1.625rem)/2))] py-(--cell-y)";
