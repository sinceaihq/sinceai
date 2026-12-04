import { defineConfig, devices } from "@playwright/test";

/**
 * Homepage headline metrics (#143) against a stand-in for the platform's public
 * projection (e2e/fixtures/reach-server.mjs):
 *
 *   npm run test:e2e:metrics
 *
 * The site fetches the projection on the server, so it runs here as `next dev`
 * with the fetch cache off (REACH_REVALIDATE_SECONDS=0) and REACH_API_URL
 * pointing at the fixture, which each test switches to its scenario. Tests run
 * one at a time because they share that fixture.
 */
const PORT = Number(process.env.E2E_METRICS_PORT ?? 3495);
const FIXTURE_PORT = Number(process.env.REACH_FIXTURE_PORT ?? 3498);

export default defineConfig({
  testDir: "./e2e",
  testMatch: "home-metrics.spec.ts",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: [
    {
      command: `node e2e/fixtures/reach-server.mjs`,
      url: `http://127.0.0.1:${FIXTURE_PORT}/health`,
      env: { REACH_FIXTURE_PORT: String(FIXTURE_PORT) },
      reuseExistingServer: false,
    },
    {
      command: `npx next dev -p ${PORT}`,
      url: `http://localhost:${PORT}/impact`,
      env: { REACH_API_URL: `http://127.0.0.1:${FIXTURE_PORT}/api/reach`, REACH_REVALIDATE_SECONDS: "0" },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
});
