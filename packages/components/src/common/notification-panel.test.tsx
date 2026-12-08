import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "../ui/tooltip";
import {
  countUnreadNotifications,
  groupNotificationsByDay,
  type NotificationItem,
  NotificationList,
  NotificationPanel,
} from "./notification-panel";

// 8 Aralık 2026, 14:30 local time: days are local, so no zone assumptions.
const now = new Date(2026, 11, 8, 14, 30);
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

const item = (id: string, time: Date, rest: Partial<NotificationItem> = {}): NotificationItem => ({
  id,
  title: `Bildirim ${id}`,
  time,
  ...rest,
});

describe("groupNotificationsByDay", () => {
  it("groups by local day: today, yesterday, then dates, newest first", () => {
    const groups = groupNotificationsByDay(
      [item("old", at(1, 9)), item("y", at(7, 23, 50)), item("t1", at(8, 8)), item("t2", at(8, 14, 20))],
      now,
    );
    expect(groups.map((g) => [g.kind, g.key])).toEqual([
      ["today", "2026-12-08"],
      ["yesterday", "2026-12-07"],
      ["date", "2026-12-01"],
    ]);
    // Newest first inside a day, whatever the input order.
    expect(groups[0]?.items.map((i) => i.id)).toEqual(["t2", "t1"]);
  });

  it("splits days at local midnight", () => {
    const groups = groupNotificationsByDay([item("late", at(7, 23, 59)), item("early", at(8, 0, 1))], now);
    expect(groups.map((g) => g.kind)).toEqual(["today", "yesterday"]);
  });

  it("gives every day one group even when the input is out of order", () => {
    const groups = groupNotificationsByDay(
      [item("a", at(3, 10)), item("b", at(5, 10)), item("c", at(3, 18)), item("d", at(5, 8))],
      now,
    );
    expect(groups.map((g) => g.key)).toEqual(["2026-12-05", "2026-12-03"]);
    expect(groups.map((g) => g.items.map((i) => i.id))).toEqual([
      ["b", "d"],
      ["c", "a"],
    ]);
  });

  it("counts a time slightly ahead of now as today and puts invalid times last", () => {
    const groups = groupNotificationsByDay(
      [item("bad", new Date(Number.NaN)), item("ahead", at(9, 0, 2)), item("t", at(8, 9))],
      now,
    );
    expect(groups.map((g) => [g.kind, g.key])).toEqual([
      ["today", "2026-12-08"],
      ["date", "invalid"],
    ]);
    expect(groups[0]?.items.map((i) => i.id)).toEqual(["ahead", "t"]);
  });

  it("returns nothing for no items and does not touch the input", () => {
    expect(groupNotificationsByDay([], now)).toEqual([]);
    const input = [item("a", at(1, 9)), item("b", at(8, 9))];
    groupNotificationsByDay(input, now);
    expect(input.map((i) => i.id)).toEqual(["a", "b"]);
  });
});

describe("countUnreadNotifications", () => {
  it("counts the items that are not read", () => {
    const items = [item("a", now), item("b", now, { read: true }), item("c", now, { read: false })];
    expect(countUnreadNotifications(items)).toBe(2);
    expect(countUnreadNotifications([])).toBe(0);
  });
});

const render = (node: React.ReactNode) => renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
const noop = () => {};

describe("NotificationList", () => {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1, 12);
  const older = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 10, 12);
  const items = [
    item("1", today, { title: "Ödeme alınamadı", body: "Tahsilat başarısız oldu.", tone: "danger" }),
    item("2", yesterday, { read: true, tone: "success" }),
    item("3", older, { tone: "info" }),
  ];

  it("groups by day with Turkish labels, the title and the body", () => {
    const out = render(<NotificationList items={items} />);
    for (const text of ["Bugün", "Dün", "Ödeme alınamadı", "Tahsilat başarısız oldu."])
      expect(out).toContain(text);
    expect(out.match(/<h3/g)).toHaveLength(3);
    expect(out).toContain("line-clamp-2");
  });

  it("marks unread rows with a dot, a screen-reader text and a stronger title", () => {
    const out = render(<NotificationList items={items} />);
    // Rows 1 and 3 are unread, row 2 is read.
    expect(out.match(/data-unread="true"/g)).toHaveLength(2);
    expect(out.match(/okunmadı/g)).toHaveLength(2);
    expect(out).toContain("font-semibold");
  });

  it("acts through onItemClick as buttons, or renders links with renderLink", () => {
    expect(render(<NotificationList items={items} />)).not.toContain("<button");
    const buttons = render(<NotificationList items={items} onItemClick={noop} />);
    expect(buttons.match(/<button type="button"/g)).toHaveLength(3);
    const links = render(
      <NotificationList
        items={items}
        renderLink={(n, props) => (
          <a href={`/bildirim/${n.id}`} {...props}>
            {props.children}
          </a>
        )}
      />,
    );
    expect(links).toContain('href="/bildirim/1"');
    expect(links).not.toContain("<button");
  });

  it("shows an empty state, with overridable texts", () => {
    const out = render(<NotificationList items={[]} />);
    expect(out).toContain("Bildirim yok");
    expect(out).toContain("Yeni bildirimler burada görünür.");
    expect(render(<NotificationList items={[]} emptyTitle="Boş" />)).toContain("Boş");
  });

  it("shows busy skeleton rows while loading, not the items", () => {
    const out = render(<NotificationList items={items} loading skeletonCount={3} />);
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Bildirimler yükleniyor");
    expect(out).not.toContain("Ödeme alınamadı");
    // Three blocks per row: the icon tile, the title and the body.
    expect(out.match(/data-slot="skeleton"/g)?.length).toBe(9);
  });
});

describe("NotificationPanel", () => {
  const items = [item("1", now), item("2", now, { read: true }), item("3", now)];

  it("renders the bell named by the count, with a badge from the unread items", () => {
    const out = render(<NotificationPanel items={items} />);
    expect(out).toContain('aria-label="Bildirimler, 2 okunmamış"');
    expect(out).toContain('data-slot="badge-anchor-count"');
    expect(out).toContain(">2<");
  });

  it("takes the count from unreadCount when given, and caps it", () => {
    expect(render(<NotificationPanel items={items} unreadCount={120} />)).toContain(">99+<");
  });

  it("is only called Bildirimler and has no badge when everything is read", () => {
    const out = render(<NotificationPanel items={[item("1", now, { read: true })]} />);
    expect(out).toContain('aria-label="Bildirimler"');
    expect(out).not.toContain("badge-anchor-count");
  });

  it("takes its texts and button props from props", () => {
    const out = render(<NotificationPanel items={items} triggerLabel="Uyarılar" id="bell" />);
    expect(out).toContain('aria-label="Uyarılar, 2 okunmamış"');
    expect(out).toContain('id="bell"');
  });
});
