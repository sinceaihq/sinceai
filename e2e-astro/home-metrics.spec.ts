import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * The homepage's 2027 facts and headline metrics (#143, platform #523, #506), against a mocked
 * platform. Each scenario starts its own Node build (astro/server/node.mjs) pointed at a local mock
 * through SINCEAI_REACH_URL / SINCEAI_FLAGSHIP_URL, because the page reads both on the server.
 *
 *   all   four tiles, applications open (flagship cta.mode REGISTER)
 *   two   today's projection (partners and reach null), flagship unreachable → confirmed fallback
 *   none  projection unavailable (404) → no numbers at all
 *
 * ASTRO_HOME_SHOTS=<dir> also saves a full-page screenshot per scenario and project.
 */
const ROOT = path.join(__dirname, "..");
const milestone = (metric: string, value: number, display: string) => ({ metric, value, display, atLeast: display.endsWith("+") });
const projection = (metrics: Record<string, unknown>) => ({
  schemaVersion: 1,
  definitionVersion: "2026-11-29.1",
  revision: "e2e0000000000001",
  asOf: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
  metrics: {
    accounts: milestone("accounts", 4500, "4,500+"),
    countries: milestone("countries", 130, "130+"),
    partners: null,
    reach: null,
    ...metrics,
  },
  countries: [],
  otherCountriesAccounts: null,
  outsideFinlandShare: null,
});
const FLAGSHIP_REGISTER = {
  schemaVersion: 1,
  state: "ANNOUNCED",
  revision: 4,
  updatedAt: new Date().toISOString(),
  event: {
    slug: "since-ai-2027",
    editionYear: 2027,
    title: "Since AI Hackathon 2027",
    startDate: "2027-10-15",
    endDate: "2027-10-17",
    timeZone: "Europe/Helsinki",
    location: "Turku, Finland",
    status: "UPCOMING",
    cta: { mode: "REGISTER", url: "https://sinceai.app/events/since-ai-2027" },
    prize: { status: "CONFIRMED", amount: 50000, currency: "EUR" },
  },
};
const ROUTES: Record<string, unknown> = {
  "/reach/all": projection({ partners: milestone("partners", 100, "100+"), reach: milestone("reach", 1_000_000, "1M+") }),
  "/reach/two": projection({}),
  "/flagship/register": FLAGSHIP_REGISTER,
};
const SCENARIOS = {
  all: { reach: "/reach/all", flagship: "/flagship/register" },
  two: { reach: "/reach/two", flagship: "/flagship/missing" },
  none: { reach: "/reach/missing", flagship: "/flagship/missing" },
} as const;
type Scenario = keyof typeof SCENARIOS;

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => resolve(port));
    });
  });
}

async function waitFor(url: string, ms = 30_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`no server at ${url}`);
}

let mock: http.Server;
const sites = new Map<Scenario, { base: string; proc: ChildProcess }>();

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  mock = http.createServer((req, res) => {
    const body = ROUTES[req.url ?? ""];
    res.writeHead(body ? 200 : 404, { "content-type": "application/json" });
    res.end(JSON.stringify(body ?? { statusCode: 404 }));
  });
  await new Promise<void>((r) => mock.listen(0, "127.0.0.1", r));
  const mockBase = `http://127.0.0.1:${(mock.address() as net.AddressInfo).port}`;
  for (const [name, s] of Object.entries(SCENARIOS) as [Scenario, (typeof SCENARIOS)[Scenario]][]) {
    const port = await freePort();
    const proc = spawn(process.execPath, ["astro/server/node.mjs"], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(port), SINCEAI_REACH_URL: mockBase + s.reach, SINCEAI_FLAGSHIP_URL: mockBase + s.flagship },
      stdio: "ignore",
    });
    sites.set(name, { base: `http://localhost:${port}`, proc });
    await waitFor(`http://localhost:${port}/privacy`);
  }
});

test.afterAll(async () => {
  for (const { proc } of sites.values()) proc.kill("SIGTERM");
  await new Promise((r) => mock?.close(r));
});

async function open(page: Page, scenario: Scenario) {
  const res = await page.goto(sites.get(scenario)!.base + "/");
  expect(res?.status()).toBe(200);
}

async function shot(page: Page, scenario: Scenario, project: string) {
  const dir = process.env.ASTRO_HOME_SHOTS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  const decline = page.getByRole("button", { name: "Decline" });
  if (await decline.isVisible()) await decline.click();
  await page.screenshot({ path: path.join(dir, `home-${scenario}-${project}.png`), fullPage: false });
  await page
    .locator("[data-reach-tiles], section[aria-labelledby=hero-title] p.max-w-xs")
    .first()
    .evaluate((e) => e.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(dir, `home-${scenario}-${project}-metrics.png`), fullPage: false });
}

/** Superseded or unconfirmed figures that must not appear anywhere on the page or in its head. */
async function expectNoRetiredClaims(page: Page) {
  const html = await page.content();
  for (const claim of ["10,000+", "120+ countries", "1,000+ builders", "€50,000+", "every November", "100K+ developers", "15+ years"]) {
    expect(html, claim).not.toContain(claim);
  }
}

test("all four tiles, in order, the server's values, reach with its qualifier; Apply when open", async ({ page }, info) => {
  await open(page, "all");
  const tiles = page.locator("[data-reach-tiles] [data-metric]");
  await expect(tiles).toHaveCount(4);
  expect(await tiles.evaluateAll((els) => els.map((e) => e.getAttribute("data-metric")))).toEqual(["reach", "countries", "partners", "accounts"]);
  await expect(tiles.nth(0)).toContainText("1M+");
  await expect(tiles.nth(0)).toContainText("Ecosystem Reach");
  const qualifier = tiles.nth(0).getByText("Combined partner-network followers");
  await expect(qualifier).toBeVisible();
  // Never clipped: the qualifier lies inside its tile and the viewport.
  const q = (await qualifier.boundingBox())!;
  const t = (await tiles.nth(0).boundingBox())!;
  expect(q.x).toBeGreaterThanOrEqual(t.x);
  expect(q.x + q.width).toBeLessThanOrEqual(t.x + t.width + 0.5);
  expect(q.x + q.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(tiles.nth(1)).toContainText("130+");
  await expect(tiles.nth(2)).toContainText("100+");
  await expect(tiles.nth(3)).toContainText("4,500+");
  const cta = page.locator("#hero-title ~ div a").first();
  await expect(cta).toContainText("Apply for 2027");
  await expect(cta).toHaveAttribute("href", "https://sinceai.app/events/since-ai-2027");
  await expect(page.locator("[data-flagship]")).toContainText("Since AI Hackathon 2027");
  await expect(page.locator("[data-flagship]")).toContainText("15–17 October 2027 · Turku, Finland · €50,000 in cash prizes");
  await expectNoRetiredClaims(page);
  await shot(page, "all", info.project.name);
});

test("today's projection: only the two supplied tiles; confirmed facts and Pre-register while the platform is unreachable", async ({ page }, info) => {
  await open(page, "two");
  const tiles = page.locator("[data-reach-tiles] [data-metric]");
  expect(await tiles.evaluateAll((els) => els.map((e) => e.getAttribute("data-metric")))).toEqual(["countries", "accounts"]);
  await expect(page.getByText("Ecosystem Reach")).toHaveCount(0);
  await expect(page.getByText("Partners & Supporters")).toHaveCount(0);
  const cta = page.locator("#hero-title ~ div a").first();
  await expect(cta).toContainText("Pre-register for 2027");
  await expect(cta).toHaveAttribute("href", "https://sinceai.app/events/since-ai-2027");
  await expect(page.locator("[data-flagship]")).toContainText("Since AI Hackathon 2027");
  await expect(page.locator("[data-flagship]")).toContainText("15–17 October 2027 · Turku, Finland · €50,000 in cash prizes");
  await expectNoRetiredClaims(page);
  await shot(page, "two", info.project.name);
});

test("projection unavailable: no metrics section and no figures, the rest of the page intact", async ({ page }, info) => {
  await open(page, "none");
  await expect(page.locator("[data-reach-tiles]")).toHaveCount(0);
  const hero = await page.locator("section[aria-labelledby=hero-title]").innerText();
  expect(hero).not.toMatch(/\d[\d,]*\s*\+|\b\d+[KMB]\+/);
  await expect(page.locator("#hero-title")).toBeVisible();
  await expect(page.locator("#hero-title ~ div a").first()).toContainText("Pre-register for 2027");
  await expectNoRetiredClaims(page);
  const description = await page.locator('meta[name="description"]').getAttribute("content");
  expect(description).toContain("Since AI Hackathon 2027: 15–17 October 2027, Turku, Finland.");
  await shot(page, "none", info.project.name);
});
