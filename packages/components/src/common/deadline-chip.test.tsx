import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DeadlineChip } from "./deadline-chip";

const now = new Date(2026, 11, 7); // Monday
const chip = (props: Partial<Parameters<typeof DeadlineChip>[0]> & { due: Date }) =>
  renderToStaticMarkup(<DeadlineChip now={now} {...props} />);
const text = (html: string) => html.replace(/<[^>]+>/g, "");

describe("DeadlineChip", () => {
  it("counts working days and turns to a warning near the end", () => {
    const open = chip({ due: new Date(2026, 11, 18) });
    expect(text(open)).toContain("9 iş günü kaldı");
    expect(open).toContain('data-state="open"');
    expect(open).toContain('data-variant="neutral"');
    const soon = chip({ due: new Date(2026, 11, 10) });
    expect(text(soon)).toContain("3 iş günü kaldı");
    expect(soon).toContain('data-variant="warning"');
  });

  it("says the last day and how late it is", () => {
    expect(text(chip({ due: now }))).toContain("Bugün son gün");
    const late = chip({ due: new Date(2026, 11, 4) });
    expect(text(late)).toContain("3 gün gecikti");
    expect(late).toContain('data-variant="danger"');
  });

  it("counts calendar days when asked", () => {
    expect(text(chip({ due: new Date(2026, 11, 18), count: "days" }))).toContain("11 gün kaldı");
  });

  it("tells whether finished work was on time", () => {
    const due = new Date(2026, 11, 10);
    expect(text(chip({ due, completedAt: new Date(2026, 11, 9, 15) }))).toContain("Süresinde tamamlandı");
    const late = chip({ due, completedAt: new Date(2026, 11, 12) });
    expect(text(late)).toContain("2 gün geç tamamlandı");
    expect(late).toContain('data-state="done"');
  });

  it("writes the last day out for screen readers and on hover", () => {
    const html = chip({ due: new Date(2026, 11, 10), showDate: true });
    expect(html).toContain('title="Son gün: 10 Aralık 2026 Perşembe"');
    expect(html).toContain('<span class="sr-only">. Son gün: 10 Aralık 2026 Perşembe</span>');
    expect(text(html)).toContain("· 10 Ara");
  });

  it("takes other texts", () => {
    expect(text(chip({ due: now, labels: { today: "Son gün bugün" } }))).toContain("Son gün bugün");
  });
});
