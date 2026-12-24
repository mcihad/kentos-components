/**
 * Accessibility findings that are known and being tracked, so the axe suite
 * (`a11y.spec.ts`) stays green without hiding anything new.
 *
 * An entry silences one rule on the elements of one page whose CSS selector
 * matches `selector`; a violation anywhere else still fails the suite. Keep
 * entries narrow (a real selector, not "*") and give each a reason:
 *
 *   - "to fix": a real kit or showcase issue; the entry is the to-do list.
 *     Delete it in the same change that fixes the issue.
 *   - anything else: why the finding is a false positive or accepted.
 */
export type KnownIssue = {
  /** axe rule id, e.g. "color-contrast". */
  rule: string;
  /** Showcase page id as the tests name it: "button", "data-table", "overview" for the home page. */
  page: string;
  /** Matched against the element's selector (axe's `target`): a substring, or a RegExp. */
  selector: string | RegExp;
  /** Why it is allowed, and where it comes from. */
  reason: string;
  /** Only in these Playwright projects (for example "phone-dark"); omitted means every project. */
  project?: string | readonly string[];
};

// Selectors are axe's own (class based); a string matches as a substring.

export const knownIssues: KnownIssue[] = [
  {
    rule: "color-contrast",
    page: "input-group",
    selector: `[data-align="end"]`,
    reason:
      "accepted: the addon of the disabled input group (opacity 0.7); WCAG 1.4.3 exempts disabled controls, axe cannot see the state",
  },
  {
    rule: "aria-required-children",
    page: "tabs",
    selector: `div[aria-label="Açık dosyalar"]`,
    reason:
      "accepted: the close buttons of closable tabs (ui/tabs.tsx) sit in the tablist; hiding them would leave touch screen readers, which have no Delete key, without a way to close a tab",
  },
  {
    rule: "aria-required-children",
    page: "app-shell",
    // Both tab demos: "Açık sayfalar" and "Açık sayfalar, işlemler köşede".
    selector: `div[aria-label="Açık sayfalar`,
    reason:
      "accepted: the close buttons of the open pages (layout/page-tabs.tsx) sit in the tablist, as in ui/tabs; hiding them would leave touch screen readers, which have no Delete key, without a way to close a tab",
  },
  {
    rule: "target-size",
    page: "multi-select",
    selector: `seçimini kaldır"]`,
    project: "desktop-light",
    reason:
      "accepted: with a mouse the × of a chip (common/combobox.tsx) is 16px; the rows of the list do the same (WCAG 2.5.8, equivalent), and a finger gets 32px with room around it",
  },
  {
    rule: "target-size",
    page: "assignee-picker",
    selector: /^\.size-8$/,
    project: "desktop-light",
    reason: "accepted: the × of a chip, as on the page multi-select",
  },
  {
    rule: "target-size",
    page: "form-fields",
    selector: "--tone-bg",
    project: ["phone-light", "phone-dark"],
    reason:
      "false positive: the target of a LegalChip on a phone is 28px, by a pseudo-element that axe does not see",
  },
  {
    rule: "target-size",
    page: "big-form",
    selector: /^#_r_\w+_-control$|\[data-slot="date-picker"\].+\.size-9/,
    project: ["phone-light", "phone-dark"],
    reason:
      "false positive: the bar at the lower edge of the screen (FormActions) lies over these two fields until the page scrolls",
  },
];
