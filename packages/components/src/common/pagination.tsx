import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon } from "lucide-react";
import { formatNumber } from "../lib/format";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

/*
 * Page navigation under a list or table. Two modes:
 *
 *   numbered: the total is known  -> "21–40 / 245", first/prev, page numbers, next/last
 *   cursor:   only "is there more" -> prev and next (APIs with page tokens)
 *
 * Pages are 1-based. In a narrow box (a phone, a table beside a menu, a drawer)
 * the page numbers give way to "2 / 13"; it goes by its own width, not by the
 * screen's. With a single page the navigation buttons are left out, and the page
 * size too when no size would make a second one.
 */

type Common = {
  /** Current page, starting at 1. */
  page: number;
  onPageChange: (page: number) => void;
  pageSize: number;
  /** Offers a page size choice when given, e.g. [20, 50, 100]; a `pageSize` beside them, as from an address, joins them. */
  pageSizes?: readonly number[];
  onPageSizeChange?: (size: number) => void;
  /** Noun for the summary, e.g. "hata" -> "21–40 / 245 hata". */
  itemLabel?: string;
  /**
   * `false` leaves "21–40 / 245" out while there are pages to turn, for a narrow list that counts
   * its records elsewhere: "‹ 2 / 13 ›" says where it stands.
   */
  summary?: boolean;
  /** Disables the controls while a page loads. */
  disabled?: boolean;
  /** The shortest form in any room: "‹ 3 / 12 ›" without page numbers or first/last. A narrow box gets it by itself. */
  compact?: boolean;
  className?: string;
};

export type PaginationProps = Common &
  (
    | { total: number; hasNextPage?: never }
    | { total?: undefined /** Cursor mode: whether a next page exists. */; hasNextPage: boolean }
  );

/** The page numbers to show: first, last, the current one and its neighbours, with gaps. */
export function pageWindow(page: number, pageCount: number, siblings = 1): (number | "gap")[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const start = Math.max(2, page - siblings);
  const end = Math.min(pageCount - 1, page + siblings);
  const out: (number | "gap")[] = [1];
  if (start > 2) out.push("gap");
  for (let p = start; p <= end; p++) out.push(p);
  if (end < pageCount - 1) out.push("gap");
  out.push(pageCount);
  return out;
}

/**
 * The sizes to choose from, always with the current one, so its box is never empty. None when all the records, `total`,
 * fit on a page of the smallest size: every size shows the same then.
 */
export function pageSizeChoices(
  sizes: readonly number[],
  current: number,
  total?: number,
): readonly number[] {
  const all = sizes.includes(current) ? sizes : [...sizes, current].sort((a, b) => a - b);
  return total !== undefined && total <= Math.min(...all) ? [] : all;
}

export function Pagination(props: PaginationProps) {
  const {
    page,
    onPageChange,
    pageSize,
    pageSizes,
    onPageSizeChange,
    itemLabel,
    summary = true,
    disabled = false,
    compact = false,
    className,
  } = props;
  const numbered = props.total !== undefined;
  const total = props.total ?? 0;
  const pageCount = numbered ? Math.max(1, Math.ceil(total / pageSize)) : undefined;
  const hasPrev = page > 1;
  const hasNext = numbered ? page < (pageCount ?? 1) : props.hasNextPage;
  // One page: nothing to move between.
  const navigable = hasPrev || hasNext;
  const summed = summary || !navigable;
  const sizes =
    pageSizes?.length && onPageSizeChange ? pageSizeChoices(pageSizes, pageSize, props.total) : [];
  const from = total === 0 && numbered ? 0 : (page - 1) * pageSize + 1;
  const to = numbered ? Math.min(total, page * pageSize) : undefined;

  const go = (p: number) => {
    if (!disabled && p !== page) onPageChange(p);
  };

  // From 52rem all of it stands on one line: the summary, the page size, seven numbers and the words.
  const wide = compact ? "hidden" : "@max-[52rem]/pages:hidden";
  const narrow = compact ? undefined : "@min-[52rem]/pages:hidden";
  const ends = compact ? "hidden" : "@max-md/pages:hidden";
  const words = compact ? "sr-only" : numbered ? "@max-[52rem]/pages:sr-only" : "@max-md/pages:sr-only";

  return (
    <nav
      aria-label="Sayfalar"
      data-slot="pagination"
      className={cn("@container/pages w-full min-w-0 text-sm", className)}
    >
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-4 gap-y-2",
          summed || sizes.length ? "justify-between" : "justify-end",
        )}
      >
        <div
          className={cn("flex min-w-0 items-center gap-3 text-muted-foreground", !summed && "empty:hidden")}
        >
          {!summed ? null : numbered ? (
            <span className="tabular" aria-live="polite">
              {total === 0 ? (
                "Kayıt yok"
              ) : (
                <>
                  <span className="font-medium text-foreground">
                    {formatNumber(from)}–{formatNumber(to ?? 0)}
                  </span>{" "}
                  / {formatNumber(total)}
                  {itemLabel ? ` ${itemLabel}` : null}
                </>
              )}
            </span>
          ) : navigable ? (
            <span className="tabular" aria-live="polite">
              Sayfa {formatNumber(page)}
            </span>
          ) : null}
          {sizes.length ? (
            <Select
              value={String(pageSize)}
              onValueChange={(v) => onPageSizeChange?.(Number(v))}
              disabled={disabled}
            >
              <SelectTrigger size="sm" className="w-auto gap-1.5" aria-label="Sayfa başına kayıt">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sizes.map((s) => (
                  <SelectItem key={s} value={String(s)}>
                    {s} / sayfa
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </div>
        {navigable ? (
          <div className="ms-auto flex items-center gap-2 md:gap-1">
            {numbered ? (
              <Button
                variant="ghost"
                size="icon-sm"
                className={ends}
                aria-label="İlk sayfa"
                disabled={disabled || !hasPrev}
                onClick={() => go(1)}
              >
                <ChevronsLeftIcon />
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              className="min-w-9 md:min-w-0"
              aria-label="Önceki sayfa"
              disabled={disabled || !hasPrev}
              onClick={() => go(page - 1)}
            >
              <ChevronLeftIcon />
              <span className={words}>Önceki</span>
            </Button>
            {numbered && pageCount ? (
              <>
                <ul className={cn("flex items-center gap-1", wide)}>
                  {pageWindow(page, pageCount).map((p, i) =>
                    p === "gap" ? (
                      // biome-ignore lint/suspicious/noArrayIndexKey: gaps are positional.
                      <li key={`gap-${i}`} aria-hidden className="w-7 text-center text-subtle">
                        …
                      </li>
                    ) : (
                      <li key={p}>
                        <Button
                          variant={p === page ? "secondary" : "ghost"}
                          size="sm"
                          className={cn("min-w-(--control-h-sm) px-2 tabular", p === page && "text-strong")}
                          aria-current={p === page ? "page" : undefined}
                          aria-label={`Sayfa ${p}`}
                          disabled={disabled}
                          onClick={() => go(p)}
                        >
                          {formatNumber(p)}
                        </Button>
                      </li>
                    ),
                  )}
                </ul>
                <span
                  className={cn("px-1.5 text-muted-foreground tabular", narrow)}
                  aria-live={summed ? undefined : "polite"}
                >
                  {summed ? null : <span className="sr-only">Sayfa </span>}
                  {formatNumber(page)} / {formatNumber(pageCount)}
                </span>
              </>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              className="min-w-9 md:min-w-0"
              aria-label="Sonraki sayfa"
              disabled={disabled || !hasNext}
              onClick={() => go(page + 1)}
            >
              <span className={words}>Sonraki</span>
              <ChevronRightIcon />
            </Button>
            {numbered && pageCount ? (
              <Button
                variant="ghost"
                size="icon-sm"
                className={ends}
                aria-label="Son sayfa"
                disabled={disabled || !hasNext}
                onClick={() => go(pageCount)}
              >
                <ChevronsRightIcon />
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </nav>
  );
}
