// Table styling of the KentOS design system. The header is a quiet band of
// labels: a light fill, sentence-case text in a muted colour, a rule under
// it that is firmer than the hairlines between rows. Body rows follow the
// density (--row-h) with a quiet hover. Every cell keeps the 16px inset of
// the table's toolbar and footer, so labels, values and controls line up.
export const theadClass = "border-(--border-default) border-b bg-(--table-header-bg) text-left";
export const thClass = "h-9 whitespace-nowrap px-4 align-middle font-medium text-muted-foreground text-xs";
export const trClass =
  "h-(--row-h) transition-colors duration-(--duration-fast) hover:bg-(--table-row-hover)";
export const tdClass = "px-4 py-2";
