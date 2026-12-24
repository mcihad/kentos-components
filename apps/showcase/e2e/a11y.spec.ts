import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { type KnownIssue, knownIssues } from "./a11y-known";
import { unseenFocus } from "./focus";
import { pageIds } from "./pages";
import { freezeTime, openPage, pageName, settle } from "./support";

// Accessibility: axe-core over every showcase page in phone-light, phone-dark
// and desktop-light, and whether every control shows that it has the focus.
// Known findings of axe are listed in a11y-known.ts; anything else fails the
// test with the rule, the selectors and axe's advice.

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const isKnown = (issue: KnownIssue, rule: string, page: string, project: string, selector: string) =>
  issue.rule === rule &&
  issue.page === page &&
  (issue.project === undefined || [issue.project].flat().includes(project)) &&
  (typeof issue.selector === "string" ? selector.includes(issue.selector) : issue.selector.test(selector));

for (const id of pageIds) {
  const name = pageName(id);
  test(name, async ({ page }, testInfo) => {
    // The same frozen "now" as the visual tests, so selectors in the known list
    // do not change with the date (the calendar's month, `time[datetime=…]`).
    await freezeTime(page);
    await openPage(page, id);
    await settle(page);
    // Colours are read mid-transition otherwise (a fading border is not the finding).
    await page.addStyleTag({
      content: "*, *::before, *::after { transition: none !important; animation: none !important; }",
    });
    // axe schedules work on timers, which stand still while the clock is paused.
    await page.clock.resume();

    const results = await new AxeBuilder({ page }).withTags(tags).analyze();

    const failures = results.violations
      .map((violation) => ({
        ...violation,
        nodes: violation.nodes.filter(
          (node) =>
            !knownIssues.some((issue) =>
              isKnown(issue, violation.id, name, testInfo.project.name, node.target.join(" >> ")),
            ),
        ),
      }))
      .filter((violation) => violation.nodes.length > 0);

    await testInfo.attach("axe-violations.json", {
      body: JSON.stringify(failures, null, 2),
      contentType: "application/json",
    });

    const report = failures
      .map((violation) => {
        const nodes = violation.nodes
          .slice(0, 8)
          .map((node) => `    ${node.target.join(" >> ")}\n      ${node.html.slice(0, 140)}`)
          .join("\n");
        const more = violation.nodes.length > 8 ? `\n    … and ${violation.nodes.length - 8} more` : "";
        return `${violation.id} (${violation.impact}): ${violation.help}\n  ${violation.helpUrl}\n${nodes}${more}`;
      })
      .join("\n\n");
    expect.soft(failures, `${name}: accessibility violations\n\n${report}\n`).toEqual([]);

    // The first: a page about the application shell has shells in its examples.
    const unseen = await unseenFocus(page.locator("main").first());
    expect(unseen, `${name}: controls that do not show the focus, or not all around`).toEqual([]);
  });
}
