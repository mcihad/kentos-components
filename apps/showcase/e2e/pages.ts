import { chromium } from "@playwright/test";
import { BASE_URL } from "./env";

/**
 * Every page of the showcase, read from the menu links on the home page (the
 * sidebar is in the DOM on a desktop viewport), so a new page is picked up
 * without touching the tests. The first process to load a spec (the runner,
 * once the web server is up) reads the DOM and hands the result to the
 * workers through the environment.
 */
async function discoverPages(): Promise<string[]> {
  const cached = process.env.E2E_PAGES;
  if (cached) return JSON.parse(cached) as string[];
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, baseURL: BASE_URL });
    await page.goto("/#/");
    await page.locator("main section h2").first().waitFor();
    const hrefs = await page
      .locator('[data-slot="sidebar-item"][href^="#/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
    const ids = [...new Set(hrefs.map((href) => href.replace(/^#\/?/, "")))];
    if (!ids.length) throw new Error(`No menu links found at ${BASE_URL}; is the showcase running?`);
    process.env.E2E_PAGES = JSON.stringify(ids);
    return ids;
  } finally {
    await browser.close();
  }
}

/** The ids of all showcase pages (`""` is the home page), in menu order. */
export const pageIds = await discoverPages();
