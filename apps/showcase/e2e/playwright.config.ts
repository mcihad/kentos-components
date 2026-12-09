import { defineConfig } from "@playwright/test";
import { APPEARANCE_KEY, BASE_URL, PORT } from "./env";

// Browser tests for the showcase: visual regression, accessibility (axe) and
// real-browser interactions. Not part of `pnpm check`; run with `pnpm test:e2e`.
//
// This uses the system Google Chrome (`channel: "chrome"`), so no browser is
// downloaded. On a machine without Chrome run `pnpm exec playwright install
// chromium` and remove the `channel` lines (here and in support.ts).

const phone = {
  viewport: { width: 360, height: 800 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 1,
} as const;

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  outputDir: "./test-results",
  // One folder of baselines per project: snapshots/<project>/<page>-<section>.png
  snapshotPathTemplate: "{testDir}/snapshots/{projectName}/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "./playwright-report" }]],
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: {
      // Rendering is deterministic on one machine; this absorbs anti-aliasing noise only.
      maxDiffPixelRatio: 0.001,
      animations: "disabled",
      caret: "hide",
      scale: "css",
    },
  },
  use: {
    baseURL: BASE_URL,
    channel: "chrome",
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
    trace: "retain-on-failure",
    // Follow the OS colour scheme, so `colorScheme` decides light or dark.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: BASE_URL,
          localStorage: [{ name: APPEARANCE_KEY, value: JSON.stringify({ mode: "system" }) }],
        },
      ],
    },
  },
  projects: [
    { name: "phone-light", use: { ...phone, colorScheme: "light" } },
    { name: "phone-dark", testMatch: /(visual|a11y)\.spec\.ts/, use: { ...phone, colorScheme: "dark" } },
    {
      name: "desktop-light",
      use: { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1, colorScheme: "light" },
    },
  ],
  webServer: {
    // The port is passed to Vite, so the config and the server cannot disagree.
    command: `pnpm -C ../ dev --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
