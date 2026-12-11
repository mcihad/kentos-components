import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SyncItem } from "../lib/sync";
import { BeforeAfter, dividerAt, dividerKey } from "./before-after";
import { InspectionChecklist } from "./inspection-checklist";
import { RouteList, type RouteListStop } from "./route-list";
import { SyncQueue, SyncQueueButton } from "./sync-queue";

const nothing = () => {};
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

describe("InspectionChecklist", () => {
  const items = [
    { id: "a", title: "Yangın tüpü dolu", section: "Yangın", critical: true },
    { id: "b", title: "Ruhsat asılı", section: "Belgeler", allowNa: false },
  ];

  it("offers the answers as named radio groups", () => {
    const html = renderToStaticMarkup(
      <InspectionChecklist items={items} value={{}} onValueChange={nothing} />,
    );
    expect(html.match(/role="radiogroup"/g)).toHaveLength(2);
    expect(html.match(/type="radio"/g)).toHaveLength(5); // "Kapsam dışı" is left out of the second
    expect(text(html)).toContain("0 / 2 madde yanıtlandı");
    expect(html).not.toContain("textarea");
  });

  it("opens the note and the camera under a failure, and counts it", () => {
    const html = renderToStaticMarkup(
      <InspectionChecklist
        items={items}
        value={{ a: { result: "fail" }, b: { result: "pass" } }}
        onValueChange={nothing}
        onComplete={nothing}
      />,
    );
    const t = text(html);
    expect(html.match(/<textarea/g)).toHaveLength(1);
    expect(t).toContain("Fotoğraf çek");
    expect(t).toContain("1 uygun · 1 uygun değil");
    expect(t).toContain("(1 kritik)");
    expect(t).toContain("Not veya fotoğraf ekle");
    expect(t).toContain("Denetimi tamamla");
  });

  it("shows a finished inspection without controls", () => {
    const html = renderToStaticMarkup(
      <InspectionChecklist items={items} value={{ a: { result: "fail", note: "Tüp boş." } }} readOnly />,
    );
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<textarea");
    const t = text(html);
    expect(t).toContain("Tüp boş.");
    expect(t).toContain("Yanıtlanmadı");
  });
});

describe("SyncQueue", () => {
  const items: SyncItem[] = [
    { id: "1", title: "Denetim 118", status: "waiting", createdAt: new Date(2026, 11, 10), size: 2048 },
    {
      id: "2",
      title: "Denetim 117",
      status: "failed",
      createdAt: new Date(2026, 11, 9),
      error: "Kayıt kilitli.",
    },
    { id: "3", title: "Denetim 116", status: "sent", createdAt: new Date(2026, 11, 8) },
  ];

  it("says what failed, why, and offers to send again", () => {
    const html = renderToStaticMarkup(
      <SyncQueue items={items} online onSendAll={nothing} onRetry={nothing} onRemove={nothing} />,
    );
    const t = text(html);
    expect(t).toContain("1 kayıt gönderilemedi");
    expect(t).toContain("Kayıt kilitli.");
    expect(html).toContain('aria-label="Denetim 117: yeniden gönder"');
    expect(html).toContain('aria-label="Denetim 118: sil"');
    expect(html).toContain('aria-label="Denetim 116: listeden kaldır"');
    expect(t.indexOf("Denetim 117")).toBeLessThan(t.indexOf("Denetim 118"));
  });

  it("waits for the connection while offline", () => {
    const html = renderToStaticMarkup(<SyncQueue items={items} online={false} onSendAll={nothing} />);
    expect(text(html)).toContain("2 kayıt bu cihazda bekliyor");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*Şimdi gönder/);
  });

  it("names the app bar button by the queue's state", () => {
    const html = renderToStaticMarkup(<SyncQueueButton items={items} online mobile={false} />);
    expect(html).toContain('aria-label="1 kayıt gönderilemedi"');
    expect(renderToStaticMarkup(<SyncQueueButton items={[]} online mobile={false} />)).toContain(
      "Gönderilecek kayıt yok",
    );
  });
});

describe("RouteList", () => {
  const stops: RouteListStop[] = [
    { id: "a", title: "Konteyner 1", status: "done" },
    { id: "b", title: "Konteyner 2", status: "skipped", note: "Yol kapalı" },
    { id: "c", title: "Konteyner 3", status: "pending", address: "12. Sok.", phone: "5321234567" },
    { id: "d", title: "Konteyner 4", status: "pending", address: "14. Sok." },
  ];

  it("opens the current stop and folds the finished ones", () => {
    const html = renderToStaticMarkup(
      <RouteList stops={stops} onStatusChange={nothing} onReorder={nothing} />,
    );
    const t = text(html);
    expect(t).toContain("2 / 4 durak");
    expect(t).toContain("1 tamamlandı, 1 atlandı");
    expect(t).not.toContain("Konteyner 1");
    expect(html.match(/data-open="true"/g)).toHaveLength(1);
    expect(html).toContain('href="tel:+905321234567"');
    expect(t).toContain("Yol tarifi");
    expect(t).toContain("Sırayı düzenle");
  });

  it("only shows without onStatusChange", () => {
    const t = text(renderToStaticMarkup(<RouteList stops={stops} directions={false} />));
    expect(t).not.toContain("Atla");
    expect(t).not.toContain("Yol tarifi");
  });

  it("says when the route is finished", () => {
    const t = text(renderToStaticMarkup(<RouteList stops={stops.slice(0, 2)} />));
    expect(t).toContain("Rota tamamlandı");
  });
});

describe("BeforeAfter", () => {
  const before = { src: "/a.jpg", alt: "Çukurlu yol", time: new Date(2026, 11, 3) };
  const after = { src: "/b.jpg", alt: "Asfalt yol" };

  it("lays the photos under a slider", () => {
    const html = renderToStaticMarkup(<BeforeAfter before={before} after={after} defaultPosition={30} />);
    expect(html).toContain('role="slider"');
    expect(html).toContain('aria-valuenow="30"');
    expect(html).toContain("3 Ara 2026");
    expect(html).toContain("inset(0 70% 0 0)");
  });

  it("shows a place for the photo not taken yet", () => {
    const html = renderToStaticMarkup(
      <BeforeAfter before={before} placeholder={<button type="button">Çek</button>} />,
    );
    expect(html).not.toContain('role="slider"');
    expect(text(html)).toContain("Sonraki fotoğraf henüz yok Çek");
  });

  it("places the divider by pointer and keyboard", () => {
    expect(dividerAt(150, { left: 100, width: 200 })).toBe(25);
    expect(dividerAt(50, { left: 100, width: 200 })).toBe(0);
    expect(dividerAt(50, { left: 100, width: 0 })).toBe(50);
    expect(dividerKey("ArrowRight", 99)).toBe(100);
    expect(dividerKey("PageDown", 50)).toBe(40);
    expect(dividerKey("Home", 50)).toBe(0);
    expect(dividerKey("a", 50)).toBeNull();
  });
});
