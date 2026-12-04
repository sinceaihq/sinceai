import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { acceptNoCookies, horizontalOverflow } from "./helpers";

/**
 * The homepage headline metrics (#143) render only what the platform's public
 * projection (#523) supplies. Run with `npm run test:e2e:metrics`
 * (playwright.metrics.config.ts starts the projection fixture).
 */
const FIXTURE = `http://127.0.0.1:${process.env.REACH_FIXTURE_PORT ?? 3498}`;
const SHOTS = process.env.E2E_SCREENSHOTS;

async function open(page: Page, scenario: string) {
  const res = await page.request.put(`${FIXTURE}/__scenario/${scenario}`);
  expect(res.status()).toBe(204);
  await acceptNoCookies(page);
  const response = await page.goto("/", { waitUntil: "load" });
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  return page.locator("section[aria-labelledby=hero-title]");
}

/** With E2E_SCREENSHOTS=<dir>: the hero (map and metrics), or the /impact definitions, per scenario and viewport. */
async function shot(page: Page, name: string, selector = "section[aria-labelledby=hero-title]") {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.locator(selector).screenshot({ path: `${SHOTS}/${name}-${test.info().project.name}.png`, animations: "disabled" });
}

async function noUnapprovedClaims(page: Page) {
  const html = await page.content();
  expect(html).not.toContain("10,000+");
  expect(html).not.toContain("10,000 AI builders");
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
}

test.describe("homepage headline metrics", () => {
  test("all four tiles from the projection, reach always with its qualifier", async ({ page }) => {
    const hero = await open(page, "all");
    const tiles = hero.locator("[data-metric]");
    await expect(tiles).toHaveCount(4);
    await expect(tiles.nth(0)).toContainText("1M+");
    await expect(tiles.nth(0)).toContainText("Ecosystem Reach");
    await expect(tiles.nth(1)).toContainText("4,500+");
    await expect(tiles.nth(1)).toContainText("Platform Accounts");
    await expect(tiles.nth(2)).toContainText("130+");
    await expect(tiles.nth(2)).toContainText("Countries & Territories");
    await expect(tiles.nth(3)).toContainText("100+");
    await expect(tiles.nth(3)).toContainText("Partners & Supporters");

    // The qualifier is visible and not clipped.
    const qualifier = tiles.nth(0).locator("[data-qualifier]");
    await expect(qualifier).toHaveText("Combined partner-network followers");
    await qualifier.scrollIntoViewIfNeeded();
    await expect(qualifier).toBeInViewport({ ratio: 1 });
    const clip = await qualifier.evaluate((el) => {
      const tile = el.closest("[data-metric]")!.getBoundingClientRect();
      const q = el.getBoundingClientRect();
      return { overflow: el.scrollWidth - el.clientWidth, inside: q.left >= tile.left && q.right <= tile.right && q.bottom <= tile.bottom };
    });
    expect(clip).toEqual({ overflow: 0, inside: true });

    // 2 × 2 on phones, one row of four on desktop.
    const boxes = await tiles.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: Math.round(r.left), y: Math.round(r.top) })));
    const columns = new Set(boxes.map((b) => b.x)).size;
    const rows = new Set(boxes.map((b) => b.y)).size;
    if (test.info().project.name === "mobile") expect({ columns, rows }).toEqual({ columns: 2, rows: 2 });
    else expect({ columns, rows }).toEqual({ columns: 4, rows: 1 });

    await expect(hero.getByRole("link", { name: /How we count/ })).toHaveAttribute("href", "/impact#headline-metrics");
    await expect(hero.locator("section[aria-labelledby=home-metrics-title] time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T/);
    await noUnapprovedClaims(page);
    await shot(page, "all");
  });

  test("only accounts and countries: today's projection after deploy", async ({ page }) => {
    const hero = await open(page, "today");
    const tiles = hero.locator("[data-metric]");
    await expect(tiles).toHaveCount(2);
    await expect(tiles.nth(0)).toContainText("4,500+");
    await expect(tiles.nth(1)).toContainText("130+");
    await expect(hero).not.toContainText("Ecosystem Reach");
    await expect(hero).not.toContainText("Partners & Supporters");
    await noUnapprovedClaims(page);
    await shot(page, "today");
  });

  test("projection not deployed (404): no numbers, the page is fine", async ({ page }) => {
    const hero = await open(page, "none");
    await expect(hero.locator("[data-metric]")).toHaveCount(0);
    await expect(hero.locator("section[aria-labelledby=home-metrics-title]")).toHaveCount(0);
    await expect(hero.getByRole("img", { name: /World map of the Since AI ecosystem/ })).toBeVisible();
    await expect(hero.getByRole("link", { name: /Join Since AI/ }).first()).toBeVisible();
    await noUnapprovedClaims(page);
    await shot(page, "none");
  });

  test("stale projection: no numbers", async ({ page }) => {
    const hero = await open(page, "stale");
    await expect(hero.locator("[data-metric]")).toHaveCount(0);
    await noUnapprovedClaims(page);
  });

  test("invalid projection (display does not match its value): no numbers", async ({ page }) => {
    const hero = await open(page, "invalid");
    await expect(hero.locator("[data-metric]")).toHaveCount(0);
    await noUnapprovedClaims(page);
  });

  test("/impact explains every metric, with the projection's date", async ({ page }) => {
    await page.request.put(`${FIXTURE}/__scenario/today`);
    await acceptNoCookies(page);
    await page.goto("/impact#headline-metrics", { waitUntil: "load" });
    const section = page.locator("#headline-metrics");
    await expect(section.getByRole("heading", { level: 2 })).toHaveText("Headline metrics and how we count them");
    await expect(section.locator("[data-definition]")).toHaveCount(4);
    await expect(section.locator("[data-definition=accounts]")).toContainText("4,500+");
    await expect(section.locator("[data-definition=accounts]")).toContainText("not a verified unique person");
    await expect(section.locator("[data-definition=reach]")).toContainText("Not published yet");
    await expect(section.locator("[data-definition=reach]")).toContainText("Combined partner-network followers");
    await expect(section.locator("[data-definition=reach]")).toContainText("not the number of unique people reached by Since AI");
    await expect(section.locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T/);
    await noUnapprovedClaims(page);
    await shot(page, "impact", "#headline-metrics");

    await page.request.put(`${FIXTURE}/__scenario/none`);
    await page.goto("/impact", { waitUntil: "load" });
    await expect(page.locator("#headline-metrics")).toContainText("The projection is not available right now");
    await expect(page.locator("#headline-metrics [data-definition]")).toHaveCount(4);
  });
});
