import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Release gate for the migrated Astro routes (#148). Every route in docs/migration/migrated-routes.txt
 * that answers 200 with HTML is a page under test; redirects and the 404 probe are covered by `npm run parity`.
 */
const ROUTES = readFileSync(path.join(__dirname, "../docs/migration/migrated-routes.txt"), "utf8")
  .split("\n")
  .map((l) => l.replace(/#.*/, "").trim())
  .filter(Boolean);
const BASELINE = JSON.parse(readFileSync(path.join(__dirname, "../docs/migration/baseline/production-a73a43d.json"), "utf8")) as {
  pages: { path: string; status: number; headers?: Record<string, string> }[];
};
// HTML pages only: a migrated feed (/blog/feed.xml) is checked by parity, not as a page.
const PAGES = ROUTES.filter((r) => {
  const page = BASELINE.pages.find((p) => p.path === r);
  return page?.status === 200 && (page.headers?.["content-type"] ?? "text/html").startsWith("text/html");
});

/** The widths #148 lists; one sweep per page instead of a project per width. */
const WIDTHS = [320, 360, 375, 390, 414, 430, 480, 768, 820, 1024, 1280, 1366, 1440, 1920, 2560, 3840];

async function settled(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Let finite entrance animations (the fade-ins) end: measured mid-fade, text is still partly
    // transparent and axe reports contrast it never has at rest (seen on slower CI runners).
    // Infinite and scroll-driven animations never finish, so they are left alone.
    await Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity && a.timeline === document.timeline)
        .map((a) => a.finished.catch(() => undefined)),
    );
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

test("the route list has pages to test", () => {
  expect(PAGES.length).toBeGreaterThan(0);
});

for (const route of PAGES) {
  test.describe(route, () => {
    test("200, one H1, no console errors, no broken images", async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      await settled(page);
      const broken = await page.evaluate(() =>
        [...document.images].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.currentSrc || img.src),
      );
      expect(broken).toEqual([]);
      // Google Analytics is not loaded until a visitor engages, so nothing external may fail here.
      expect(errors).toEqual([]);
    });

    test("no serious or critical axe violations (WCAG 2.2 A/AA rules)", async ({ page }) => {
      await page.goto(route);
      await settled(page);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      const serious = results.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
      expect(serious).toEqual([]);
    });

    test("no horizontal overflow from 320 to 3840 px", async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "one sweep is enough; it sets every width itself");
      await page.goto(route);
      const overflowing: string[] = [];
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await settled(page);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (over > 0) overflowing.push(`${width}px: +${over}px`);
      }
      expect(overflowing).toEqual([]);
    });

    test("readable and navigable without JavaScript", async ({ browser }) => {
      const context = await browser.newContext({ javaScriptEnabled: false });
      const page = await context.newPage();
      await page.goto(route);
      await expect(page.locator("h1")).toBeVisible();
      // The desktop navigation and footer links are plain links.
      await expect(page.locator("footer a[href='/privacy']")).toBeVisible();
      // The cookie banner only appears when JavaScript can store the choice.
      await expect(page.locator("[data-cookie-banner]")).toBeHidden();
      await context.close();
    });

    test("no entrance animation under reduced motion", async ({ browser }) => {
      const context = await browser.newContext({ reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.goto(route);
      const animated = await page.evaluate(() =>
        [...document.querySelectorAll(".fade-in, .fade-in-view")].filter((el) => getComputedStyle(el).animationName !== "none").length,
      );
      expect(animated).toBe(0);
      await context.close();
    });

    test("keyboard: the first Tab lands on a visible, outlined link", async ({ page }) => {
      await page.goto(route);
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return { tag: el.tagName, outline: s.outlineStyle, visible: r.width > 0 && r.height > 0 };
      });
      expect(focused).toMatchObject({ tag: "A", visible: true });
      expect(focused?.outline).not.toBe("none");
    });
  });
}

test.describe("mobile menu", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens as a modal, traps focus, closes on Escape and returns focus", async ({ page }) => {
    await page.goto(PAGES[0]);
    const open = page.getByRole("button", { name: "Open menu" });
    await open.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Navigation menu" });
    await expect(dialog).toBeVisible();
    await expect(page.getByRole("button", { name: "Close menu" })).toBeFocused();
    await expect(open).toHaveAttribute("aria-expanded", "true");
    // Focus stays inside the dialog.
    for (let i = 0; i < 20; i++) await page.keyboard.press("Tab");
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
    await expect(open).toHaveAttribute("aria-expanded", "false");
  });
});

test.describe("cookie consent", () => {
  test("asks once, remembers the choice, and the privacy page can reset it", async ({ page }) => {
    await page.goto("/privacy");
    const banner = page.locator("[data-cookie-banner]");
    await expect(banner).toBeVisible();
    await page.getByRole("button", { name: "Decline" }).click();
    await expect(banner).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem("cookie_consent"))).toBe("denied");
    await page.reload();
    await expect(banner).toBeHidden();
    await page.getByRole("button", { name: "Manage cookie preferences" }).click();
    await page.waitForLoadState("load");
    await expect(banner).toBeVisible();
  });
});

test.describe("Hackathon 2026 wrap-up card (HackathonPopup)", () => {
  test("appears after the visitor reads a third of the page, takes no focus, closes with Escape and stays closed", async ({ page }) => {
    await page.goto("/about");
    const card = page.getByRole("complementary", { name: "Since AI Hackathon 2026" });
    await expect(card).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.5));
    await expect(card).toBeVisible();
    await expect(card).not.toContainText("Apply");
    // It never takes focus: the visitor keeps reading where they were.
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    const results = await new AxeBuilder({ page }).include('aside[aria-labelledby="hackathon-popup-title"]').analyze();
    expect(results.violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(card).toHaveCount(0);
    await page.reload();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.5));
    await page.waitForTimeout(300);
    await expect(card).toHaveCount(0);
  });

  test("is not shown on /hackathon, the recap itself", async ({ page }) => {
    await page.goto("/hackathon");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.5));
    await page.waitForTimeout(300);
    await expect(page.getByRole("complementary", { name: "Since AI Hackathon 2026" })).toHaveCount(0);
  });
});
