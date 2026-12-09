// Constants shared by the config and the specs. Nothing in here may start a
// browser: the config imports this file before the web server is up.

/** The one place the showcase port lives. E2E_PORT lets a second checkout run beside the main one. */
export const PORT = Number(process.env.E2E_PORT ?? 5320);
export const BASE_URL = `http://localhost:${PORT}`;

/** The showcase stores the chosen appearance under this key (see src/main.tsx). */
export const APPEARANCE_KEY = "kentos-showcase-appearance";

/** "Now" for the visual and accessibility tests: pages show relative times and "today". Istanbul local time. */
export const FIXED_TIME = new Date("2026-12-08T10:00:00+03:00");
