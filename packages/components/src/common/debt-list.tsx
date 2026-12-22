import { CircleCheckIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useId } from "react";
import { compareDays, formatDay } from "../lib/date";
import {
  type DebtItem,
  type DebtTotals,
  debtGroups,
  debtTotals,
  overdueDebts,
  toggleDebt,
} from "../lib/debt";
import { formatMoney } from "../lib/money";
import { cn } from "../lib/utils";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";

/*
 * A citizen's debts and instalments to pick and pay together: grouped by
 * kind (emlak vergisi, ÇTV, su), each with its due date, how late it is and
 * its late fee; the sum of the picked items stays at the bottom of the
 * screen on phones with the pay button beside it.
 *
 *   <DebtList items={debts} value={picked} onValueChange={setPicked} sequential
 *     actions={(totals) => <Button disabled={!totals.count}>Öde</Button>} />
 */

/** The texts of `DebtList`. */
export type DebtListLabels = {
  selectAll: string;
  selectOverdue: string;
  clear: string;
  due: (date: string) => string;
  overdue: (days: number) => string;
  today: string;
  paid: string;
  penalty: (amount: string) => string;
  selected: (count: number) => string;
  amount: string;
  penaltyTotal: string;
  total: string;
  empty: string;
};

const defaultLabels: DebtListLabels = {
  selectAll: "Tümünü seç",
  selectOverdue: "Gecikenleri seç",
  clear: "Seçimi temizle",
  due: (date) => `Son ödeme: ${date}`,
  overdue: (days) => `${days} gün gecikti`,
  today: "Son gün bugün",
  paid: "Ödendi",
  penalty: (amount) => `Gecikme zammı ${amount}`,
  selected: (count) => (count ? `${count} kalem seçildi` : "Kalem seçilmedi"),
  amount: "Ana para",
  penaltyTotal: "Gecikme zammı",
  total: "Toplam",
  empty: "Borç bulunmuyor.",
};

/**
 * Debts as rows with check boxes, grouped by `category`. Unpaid rows can
 * be picked (the whole row is the hit area); paid ones are shown muted.
 * `sequential` keeps each category oldest first. The summary shows the
 * picked count, principal, late fee and total, and the `actions` for them;
 * on phones it sticks to the bottom (`sticky`).
 */
export function DebtList({
  items,
  value,
  onValueChange,
  sequential = false,
  now,
  currency = "TRY",
  actions,
  sticky = true,
  labels,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "defaultValue"> & {
  items: readonly DebtItem[];
  /** Ids of the picked items. */
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  /** Pays each category oldest first: picking an item picks the earlier ones too. */
  sequential?: boolean;
  /** Today, for how late an item is; the current time by default. */
  now?: Date;
  /** ISO currency of the amounts; TRY by default. */
  currency?: string;
  /** Buttons beside the total (Öde, Makbuz), given the picked totals. */
  actions?: (totals: DebtTotals) => ReactNode;
  /** The summary sticks to the bottom of the scrolling area on phones. */
  sticky?: boolean;
  /** Texts to change; the Turkish defaults for the rest. */
  labels?: Partial<DebtListLabels>;
}) {
  const texts = { ...defaultLabels, ...labels };
  const base = useId();
  const today = now ?? new Date();
  const money = (n: number) => formatMoney(n, currency);
  const open = items.filter((i) => !i.paid);
  const late = overdueDebts(items, today);
  const totals = debtTotals(items, value);
  const allPicked = open.length > 0 && open.every((i) => value.includes(i.id));

  if (items.length === 0) {
    return (
      <div data-slot="debt-list" className={cn("text-muted-foreground text-sm", className)} {...props}>
        {texts.empty}
      </div>
    );
  }

  return (
    <div data-slot="debt-list" className={cn("grid min-w-0 grid-cols-1 gap-4", className)} {...props}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-h-10 items-center gap-2.5 font-medium text-sm md:min-h-0">
          <Checkbox
            id={`${base}-all`}
            checked={allPicked ? true : open.some((i) => value.includes(i.id)) ? "indeterminate" : false}
            disabled={open.length === 0}
            onCheckedChange={() => onValueChange(allPicked ? [] : open.map((i) => i.id))}
          />
          <label htmlFor={`${base}-all`}>{texts.selectAll}</label>
        </div>
        {late.length > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              onValueChange(items.filter((i) => late.includes(i) || value.includes(i.id)).map((i) => i.id))
            }
          >
            {texts.selectOverdue} ({late.length})
          </Button>
        ) : null}
        {value.length > 0 ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onValueChange([])}>
            {texts.clear}
          </Button>
        ) : null}
      </div>

      {debtGroups(items).map(([category, list]) => {
        const groupTotal = debtTotals(
          list,
          list.filter((i) => !i.paid).map((i) => i.id),
        ).total;
        return (
          <section key={category} aria-label={category || undefined} className="grid grid-cols-1 gap-2">
            {category ? (
              <h3 className="flex items-baseline justify-between gap-3 font-semibold text-sm text-strong">
                {category}
                {groupTotal > 0 ? (
                  <span className="font-normal text-muted-foreground text-xs tabular">
                    {money(groupTotal)}
                  </span>
                ) : null}
              </h3>
            ) : null}
            <ul className="divide-y rounded-lg border bg-card">
              {list.map((item) => {
                const id = `${base}-${item.id}`;
                const lateBy = Math.round(compareDays(today, item.due) / 86_400_000);
                const picked = value.includes(item.id);
                return (
                  <li
                    key={item.id}
                    data-slot="debt-item"
                    data-state={item.paid ? "paid" : picked ? "picked" : undefined}
                    className={cn(
                      // The amount goes under the text where both have too little room: a phone with large text.
                      "relative flex flex-wrap items-start gap-x-3 gap-y-1 px-3 py-3 transition-colors duration-(--duration-fast) first:rounded-t-lg last:rounded-b-lg md:px-4",
                      picked && "bg-brand-subtle",
                      !item.paid && !picked && "pointer-fine:hover:bg-(--surface-hover)",
                    )}
                  >
                    {item.paid ? (
                      <CircleCheckIcon
                        aria-hidden
                        className="mt-0.5 size-[18px] shrink-0 text-(--status-success-fg)"
                      />
                    ) : (
                      <Checkbox
                        id={id}
                        className="mt-0.5"
                        checked={picked}
                        onCheckedChange={() =>
                          onValueChange(toggleDebt(items, value, item.id, { sequential }))
                        }
                      />
                    )}
                    <label
                      htmlFor={item.paid ? undefined : id}
                      className={cn(
                        "grid min-w-0 flex-1 basis-28 grid-cols-1 gap-1",
                        // The whole row picks the item.
                        !item.paid && "cursor-pointer before:absolute before:inset-0 before:content-['']",
                      )}
                    >
                      <span
                        className={cn(
                          "font-medium text-sm leading-snug",
                          item.paid && "text-muted-foreground",
                        )}
                      >
                        {item.title}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground text-xs">
                        {item.reference ? <span className="tabular">{item.reference}</span> : null}
                        <span>{texts.due(formatDay(item.due))}</span>
                        {item.paid ? (
                          <Badge variant="success" size="sm">
                            {texts.paid}
                          </Badge>
                        ) : lateBy > 0 ? (
                          <Badge variant="danger" size="sm">
                            {texts.overdue(lateBy)}
                          </Badge>
                        ) : lateBy === 0 ? (
                          <Badge variant="warning" size="sm">
                            {texts.today}
                          </Badge>
                        ) : null}
                      </span>
                      {item.penalty && !item.paid ? (
                        <span className="text-(--status-danger-fg) text-xs tabular md:hidden">
                          {texts.penalty(money(item.penalty))}
                        </span>
                      ) : null}
                    </label>
                    <span className="ms-auto grid shrink-0 justify-items-end gap-1 text-end">
                      <span
                        className={cn(
                          "font-semibold text-sm tabular",
                          item.paid && "font-normal text-muted-foreground line-through",
                        )}
                      >
                        {money(item.amount + (item.penalty ?? 0))}
                      </span>
                      {item.penalty && !item.paid ? (
                        <span className="hidden text-(--status-danger-fg) text-xs tabular md:inline">
                          {texts.penalty(money(item.penalty))}
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <div
        data-slot="debt-summary"
        className={cn(
          "grid gap-3 rounded-lg border bg-card p-3 md:flex md:items-center md:justify-between md:p-4",
          sticky &&
            "max-md:sticky max-md:bottom-[var(--shell-bottom,0px)] max-md:z-10 max-md:mb-[env(safe-area-inset-bottom)] max-md:shadow-(--shadow-lg)",
        )}
      >
        <div aria-live="polite" className="grid gap-0.5">
          <span className="text-muted-foreground text-xs">{texts.selected(totals.count)}</span>
          <span className="flex items-baseline gap-2">
            <span className="text-muted-foreground text-sm">{texts.total}</span>
            <span className="font-semibold text-lg text-strong tabular">{money(totals.total)}</span>
          </span>
          {totals.penalty > 0 ? (
            <span className="text-muted-foreground text-xs tabular">
              {texts.amount} {money(totals.amount)} · {texts.penaltyTotal} {money(totals.penalty)}
            </span>
          ) : null}
        </div>
        {actions ? <div className="grid gap-2 md:flex">{actions(totals)}</div> : null}
      </div>
    </div>
  );
}
