import { defineConfig, devices } from "@playwright/test";

/**
 * Quality gate for the Astro site (#148, #142): accessibility, responsive overflow, keyboard,
 * no-JavaScript and reduced-motion checks on every route in docs/migration/migrated-routes.txt.
 *
 *   cd astro && npm run build:node && cd ..
 *   npx playwright test -c playwright.astro.config.ts
 *
 * Serves the Node build (astro/server/node.mjs). ASTRO_E2E_BASE=<url> runs against another server.
 * e2e-astro/performance.spec.ts is the performance budget (budgets in e2e-astro/budgets.json).
 */
const PORT = Number(process.env.ASTRO_E2E_PORT ?? 4352);
const BASE = process.env.ASTRO_E2E_BASE;

export default defineConfig({
  testDir: "./e2e-astro",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: BASE ?? `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: BASE
    ? undefined
    : {
        command: `node astro/server/node.mjs`,
        // A configured contact form (#145) so its fields are under test; the address goes nowhere
        // (port 9, discard), and no test submits it.
        env: {
          PORT: String(PORT),
          CONTACT_INTAKE_URL: "http://127.0.0.1:9/api/contact/enquiries",
          CONTACT_INTAKE_TOKEN: "quality-gate-only-not-a-real-credential",
          // Cloudflare's documented always-pass test site key; the widget script itself is answered
          // locally by the spec (e2e-astro/quality.spec.ts), so nothing reaches Cloudflare.
          TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
        },
        url: `http://localhost:${PORT}/privacy`,
        reuseExistingServer: true,
        timeout: 60_000,
      },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "tablet", use: { ...devices["Desktop Chrome"], viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: false } },
    // The other engines (#148): ASTRO_ALL_BROWSERS=1 on a release candidate. Emulation is not a real
    // Safari or device — the manual release smoke in docs/migration/QUALITY-GATES.md still applies.
    ...(process.env.ASTRO_ALL_BROWSERS === "1"
      ? [
          { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 1440, height: 900 } } },
          { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
          { name: "iphone", use: { ...devices["iPhone 15"] } },
        ]
      : []),
  ],
});
