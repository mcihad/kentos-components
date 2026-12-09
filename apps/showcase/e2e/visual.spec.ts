import { expect, test } from "@playwright/test";
import { pageIds } from "./pages";
import { demoSections, freezeTime, openPage, pageName, settle, slug } from "./support";

// Visual regression: every Demo card of every showcase page, in each project
// (phone-light, phone-dark, desktop-light). Baselines live in
// e2e/snapshots/<project>/<page>-<section>.png and are recorded with
// `pnpm test:visual:update`.

const stylePath = new URL("./visual.css", import.meta.url).pathname;

for (const id of pageIds) {
  const name = pageName(id);
  test(name, async ({ page }) => {
    await freezeTime(page);
    await openPage(page, id);
    await settle(page);

    const sections = demoSections(page);
    const count = await sections.count();
    expect(count, `${name} has no demo sections`).toBeGreaterThan(0);

    const used = new Set<string>();
    for (let i = 0; i < count; i++) {
      const section = sections.nth(i);
      // A Demo card has an id made from its title; other sections are named after their heading.
      const key = (await section.getAttribute("id")) || (await section.locator("h2").first().textContent());
      const base = `${name}-${slug(key ?? `section-${i + 1}`)}`;
      let file = base;
      // Two sections can share a heading; keep every snapshot name unique.
      for (let n = 2; used.has(file); n++) file = `${base}-${n}`;
      used.add(file);
      await expect.soft(section, file).toHaveScreenshot(`${file}.png`, { stylePath });
    }
  });
}
