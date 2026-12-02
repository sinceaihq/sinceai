import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

// The contact form's Turnstile widget (#145): its script is answered here with a stand-in that fills
// the token field as the real widget does, so the gate never depends on Cloudflare.
const TURNSTILE_STAND_IN = `
  for (const el of document.querySelectorAll(".cf-turnstile")) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "cf-turnstile-response";
    input.value = "quality-gate-token";
    el.append(input);
  }
  window.turnstile = { reset() {} };
`;
test.beforeEach(async ({ page }) => {
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({ contentType: "application/javascript", body: TURNSTILE_STAND_IN }),
  );
});

/**
 * Release gate for the migrated Astro routes (#148). Every route in docs/migration/migrated-routes.txt
 * that answers 200 is a page under test; redirects and the 404 probe are covered by `npm run parity`.
 */
const ROUTES = readFileSync(path.join(__dirname, "../docs/migration/migrated-routes.txt"), "utf8")
  .split("\n")
  .map((l) => l.replace(/#.*/, "").trim())
  .filter(Boolean);
const BASELINE = JSON.parse(readFileSync(path.join(__dirname, "../docs/migration/baseline/production-a73a43d.json"), "utf8")) as {
  pages: { path: string; status: number }[];
};
/** Pages new on the Astro site (no Next.js original, so not in the baseline): gated the same way. */
const NEW_PAGES = ["/careers"];
const PAGES = [...ROUTES.filter((r) => BASELINE.pages.find((p) => p.path === r)?.status === 200), ...NEW_PAGES];

/** The widths #148 lists; one sweep per page instead of a project per width. */
const WIDTHS = [320, 360, 375, 390, 414, 430, 480, 768, 820, 1024, 1280, 1366, 1440, 1920, 2560, 3840];

async function settled(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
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

test.describe("contact form (#145)", () => {
  test("labelled fields; errors are announced, linked and focused; a failed send keeps the draft", async ({ page }) => {
    await page.goto("/contact");
    const form = page.locator("[data-contact-form]");
    await expect(form).toBeVisible();
    for (const name of ["Name", "Email", "Organisation (optional)", "Topic", "Message"]) {
      await expect(page.getByLabel(name, { exact: true })).toBeVisible();
    }
    // Invalid: the server answers 400 and the enhanced form marks the fields.
    await page.getByLabel("Email", { exact: true }).fill("nope");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
    await expect(page.getByLabel("Name", { exact: true })).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#contact-email-error")).toBeVisible();
    await expect(page.locator("[data-contact-status]")).toContainText("Check the highlighted fields");
    // Valid, but the intake is unreachable in this test: no false "received", the draft stays.
    await page.getByLabel("Name", { exact: true }).fill("Synthetic Tester");
    await page.getByLabel("Email", { exact: true }).fill("tester@example.invalid");
    await page.getByLabel("Topic", { exact: true }).selectOption("GENERAL");
    await page.getByLabel("Message", { exact: true }).fill("Draft that must survive");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator("[data-contact-status]")).toContainText("could not be sent right now");
    await expect(page.locator("[data-contact-status]")).not.toContainText("received");
    await expect(page.getByLabel("Message", { exact: true })).toHaveValue("Draft that must survive");
    await expect(page.getByRole("button", { name: "Send message" })).toBeEnabled();
  });

  test("the human check loads only once the visitor starts on the form", async ({ page }) => {
    const toCloudflare: string[] = [];
    page.on("request", (r) => {
      if (r.url().startsWith("https://challenges.cloudflare.com/")) toCloudflare.push(r.url());
    });
    await page.goto("/contact");
    await page.waitForLoadState("networkidle");
    expect(toCloudflare).toEqual([]);
    await page.getByLabel("Name", { exact: true }).focus();
    await expect.poll(() => toCloudflare.length).toBeGreaterThan(0);
    await expect(page.locator('[name="cf-turnstile-response"]')).toHaveValue("quality-gate-token");
  });

  test("a partnership CTA preselects the topic", async ({ page }) => {
    await page.goto("/contact?topic=partnership");
    await expect(page.getByLabel("Topic", { exact: true })).toHaveValue("PARTNERSHIP");
  });
});
