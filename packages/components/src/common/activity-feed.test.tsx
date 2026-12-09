import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { addDays, formatDay, startOfDay } from "../lib/date";
import { TooltipProvider } from "../ui/tooltip";
import { ActivityFeed, type ActivityFeedProps, type ActivityItem } from "./activity-feed";

// Days are relative to the real clock, which is what the feed reads.
const midnight = startOfDay(new Date());
const at = (daysAgo: number, hour: number, minute = 0) => {
  const day = addDays(midnight, -daysAgo);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
};

const item = (id: string, time: Date, rest: Partial<ActivityItem> = {}): ActivityItem => ({
  id,
  action: `Olay ${id}`,
  time,
  ...rest,
});

const render = (props: Partial<ActivityFeedProps> = {}) =>
  renderToStaticMarkup(
    <TooltipProvider>
      <ActivityFeed items={[]} {...props} />
    </TooltipProvider>,
  );

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("ActivityFeed", () => {
  const items = [
    item("old", at(5, 10), { action: "Başvuru oluşturuldu" }),
    item("y", at(1, 16), { actor: { name: "Ahmet Y." }, action: "belgeyi onayladı", tone: "success" }),
    item("t1", at(0, 0, 5), { tone: "warning", action: "Süre doldu" }),
  ];

  it("groups by day: Bugün, Dün, then the date, newest first", () => {
    const html = render({ items });
    const headings = [...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map((m) => m[1]);
    expect(headings).toEqual(["Bugün", "Dün", formatDay(at(5, 10))]);
    expect(html.indexOf("Süre doldu")).toBeLessThan(html.indexOf("belgeyi onayladı"));
    expect(html.indexOf("belgeyi onayladı")).toBeLessThan(html.indexOf("Başvuru oluşturuldu"));
    // Every group is a labelled section with its own timeline.
    expect(count(html, 'data-slot="activity-feed-group"')).toBe(3);
    expect(count(html, 'aria-labelledby="')).toBe(3);
  });

  it("shows the actor with an avatar and name, and a system event with the action alone", () => {
    const html = render({ items });
    expect(html).toContain("Ahmet Y.");
    expect(html).toContain('data-slot="avatar"');
    expect(count(html, 'data-slot="avatar"')).toBe(1);
    expect(html).toContain("Başvuru oluşturuldu");
  });

  it("marks the tone with its colour and icon, and shows a plain dot without one", () => {
    const html = render({ items });
    expect(html).toContain('data-tone="success"');
    expect(html).toContain("--status-success-bg");
    expect(html).toContain('data-tone="warning"');
    // The system event has neither a tone nor an icon circle.
    const plain = render({ items: [item("a", at(0, 9))] });
    expect(plain).not.toContain("data-tone");
    expect(plain).not.toContain("rounded-full border");
  });

  it("writes every time as a relative time in its own <time>, focusable for the exact date", () => {
    const html = render({ items });
    expect(count(html, 'data-slot="relative-time"')).toBe(3);
    expect(html).toContain('tabindex="0"');
    // A <time> inside a <time> is invalid.
    expect(html).not.toMatch(/<time[^>]*>\s*<time/);
  });

  it("shows a comment as a quoted card and attachments as chips", () => {
    const html = render({
      items: [
        item("c", at(0, 9), {
          body: "Eksik evrak tamamlandı.",
          attachments: [{ name: "dilekce.pdf", href: "/dosya/1" }, { name: "ek.jpg" }],
        }),
      ],
    });
    expect(html).toContain("<blockquote");
    expect(html).toContain("Eksik evrak tamamlandı.");
    expect(html).toContain('href="/dosya/1"');
    // Without href or a handler a chip is plain text.
    expect(html).toMatch(/<span data-slot="activity-attachment"[^>]*>[\s\S]*ek\.jpg/);
    expect(count(html, 'data-slot="activity-attachment"')).toBe(2);
    // Chips have the 40px touch height.
    expect(html).toContain("h-[max(var(--control-h-sm),2.5rem)]");
  });

  it("makes a chip without href a button when a handler is given", () => {
    const html = render({
      onAttachmentClick: () => {},
      items: [item("c", at(0, 9), { attachments: [{ name: "ek.jpg" }, { name: "b.pdf", href: "/b" }] })],
    });
    expect(html).toMatch(/<button[^>]*data-slot="activity-attachment"/);
    expect(html).toMatch(/<a data-slot="activity-attachment" href="\/b"/);
  });

  it("shows initialCount items across days and a button for the rest", () => {
    const many = [
      item("a", at(0, 12)),
      item("b", at(0, 11)),
      item("c", at(1, 12)),
      item("d", at(1, 11)),
      item("e", at(2, 12)),
    ];
    const html = render({ items: many, initialCount: 3 });
    expect(count(html, 'data-slot="activity-item"')).toBe(3);
    expect(html).toContain("Daha fazla göster (2)");
    // The day that has nothing left to show has no heading.
    expect(count(html, "<h3")).toBe(2);
    expect(html).not.toContain("Olay e");
    expect(render({ items: many, initialCount: 3, showMoreLabel: (n) => `${n} tane daha` })).toContain(
      "2 tane daha",
    );
  });

  it("has no button when everything fits", () => {
    expect(render({ items, initialCount: 3 })).not.toContain("Daha fazla göster");
    expect(render({ items })).not.toContain("Daha fazla göster");
  });

  it("shows skeletons while loading and an empty state without items", () => {
    const loading = render({ items, loading: true });
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Hareketler yükleniyor");
    expect(loading).not.toContain("Süre doldu");
    const empty = render();
    expect(empty).toContain("Henüz hareket yok");
    expect(empty).not.toContain("<h3");
  });

  it("puts the composer at the end, also when there is nothing else", () => {
    const form = <form data-form="comment">Yorum yaz</form>;
    for (const props of [{ items }, { items: [] }, { items, loading: true }]) {
      const html = render({ ...props, composer: form });
      expect(html).toContain('data-slot="activity-feed-composer"');
      expect(html.indexOf("Yorum yaz")).toBeGreaterThan(html.indexOf('data-slot="activity-feed"'));
    }
    const filled = render({ items, composer: form });
    expect(filled.indexOf("Yorum yaz")).toBeGreaterThan(filled.indexOf("Başvuru oluşturuldu"));
    expect(render({ items })).not.toContain("activity-feed-composer");
  });
});
