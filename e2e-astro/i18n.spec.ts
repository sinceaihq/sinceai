import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Languages (#149, docs/migration/I18N-ROUTING.md): the selector, the offer, no redirect by language,
 * and the noindex-while-draft rule, on the Node build. The translated pages themselves get the same
 * page checks as the migrated English routes in quality.spec.ts.
 */
const REGISTRY = JSON.parse(readFileSync(path.join(__dirname, "../astro/src/i18n/registry.json"), "utf8")) as {
  pages: Record<string, Record<string, { status: "draft" | "reviewed"; reviewedBy: string | null }>>;
};
const TRANSLATED = Object.entries(REGISTRY.pages).flatMap(([p, t]) => Object.keys(t).map((code) => ({ path: `/${code}${p === "/" ? "" : p}`, code, ...t[code] })));
const DRAFTS = TRANSLATED.filter((t) => t.status === "draft");
const WIDTHS = [320, 360, 390, 768, 1024, 1440, 2560, 3840];
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function seriousViolations(page: Page, include?: string) {
  let builder = new AxeBuilder({ page }).withTags(WCAG);
  if (include) builder = builder.include(include);
  const results = await builder.analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

test("there are translated pages to test", () => {
  expect(TRANSLATED.length).toBeGreaterThan(0);
});

for (const t of TRANSLATED) {
  test.describe(t.path, () => {
    test("200 in its language, one H1, no console errors, no serious axe violations", async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(t.path);
      expect(res?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", t.code);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator(`link[rel="canonical"]`)).toHaveAttribute("href", `https://sinceai.ai${t.path}`);
      // The still-English header and footer say so, for screen readers.
      await expect(page.locator("header[data-site-header]")).toHaveAttribute("lang", "en");
      await expect(page.locator("footer")).toHaveAttribute("lang", "en");
      await page.evaluate(() => document.fonts.ready);
      expect(await seriousViolations(page)).toEqual([]);
      expect(errors).toEqual([]);
    });

    test("no horizontal overflow from 320 to 3840 px", async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "one sweep is enough; it sets every width itself");
      await page.goto(t.path);
      const overflowing: string[] = [];
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (over > 0) overflowing.push(`${width}px: +${over}px`);
      }
      expect(overflowing).toEqual([]);
    });
  });
}

test.describe("draft translations", () => {
  test("are noindex, carry no hreflang, say they are drafts, and are absent from the sitemap", async ({ page, request }) => {
    for (const t of DRAFTS) {
      await page.goto(t.path);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
      await expect(page.locator('meta[name="googlebot"]')).toHaveCount(0);
      await expect(page.locator("link[hreflang]")).toHaveCount(0);
      await expect(page.locator("[data-draft-notice]")).toBeVisible();
      await expect(page.locator("[data-draft-notice] a")).toHaveAttribute("href", t.path.replace(/^\/[a-z]{2}/, "") || "/");
    }
    // The English page they translate: indexable, and no hreflang while no translation is reviewed.
    await page.goto("/faq");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
    await expect(page.locator("link[hreflang]")).toHaveCount(0);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    for (const t of DRAFTS) expect(sitemap).not.toContain(`https://sinceai.ai${t.path}<`);
    expect(sitemap).toContain("<loc>https://sinceai.ai/faq</loc>");
    expect(sitemap).not.toContain("xhtml:link");
  });

  test("no placeholder pages: an untranslated page or language home is a 404", async ({ request }) => {
    for (const p of ["/de/about", "/de", "/fi/privacy", "/en/faq"]) expect((await request.get(p, { maxRedirects: 0 })).status(), p).toBe(404);
  });
});

test.describe("no redirect by language", () => {
  test("a German Accept-Language gets the English page it asked for, with 200", async ({ request }) => {
    for (const p of ["/", "/faq", "/about", "/privacy"]) {
      const res = await request.get(p, { headers: { "accept-language": "de-DE,de;q=0.9" }, maxRedirects: 0 });
      expect(res.status(), p).toBe(200);
      expect(res.headers()["location"], p).toBeUndefined();
      expect(await res.text()).toMatch(/<html lang="en"/);
    }
  });
});

test.describe("the language offer", () => {
  test.use({ locale: "de-DE" });

  test("a German browser on /faq is offered the German page, quietly, and can dismiss it for good", async ({ page, context }) => {
    await page.goto("/faq");
    await expect(page).toHaveURL(/\/faq$/);
    const offer = page.getByRole("complementary", { name: "Diese Seite gibt es auch auf Deutsch." });
    await expect(offer).toBeVisible();
    await expect(offer).toHaveAttribute("lang", "de");
    await expect(offer.getByRole("link", { name: "Auf Deutsch lesen" })).toHaveAttribute("href", "/de/faq");
    // It takes no focus and moves nobody.
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    expect(await seriousViolations(page, "[data-locale-offer]")).toEqual([]);
    expect((await context.cookies()).find((c) => c.name === "sinceai_locale")).toBeUndefined();
    await offer.getByRole("button", { name: "Nein, danke" }).click();
    await expect(offer).toBeHidden();
    // Dismissing is not a language choice.
    expect((await context.cookies()).find((c) => c.name === "sinceai_locale")).toBeUndefined();
    await page.reload();
    await page.waitForLoadState("load");
    await expect(page.locator("[data-locale-offer] aside:visible")).toHaveCount(0);
  });

  test("following the offer is an explicit choice: it lands on /de/faq and saves the cookie", async ({ page, context }) => {
    await page.goto("/faq");
    await page.getByRole("link", { name: "Auf Deutsch lesen" }).click();
    await expect(page).toHaveURL(/\/de\/faq$/);
    expect((await context.cookies()).find((c) => c.name === "sinceai_locale")?.value).toBe("de");
    // On the page in the language asked for, nothing more is offered.
    await expect(page.locator("[data-locale-offer] aside:visible")).toHaveCount(0);
  });

  test("is not shown where the page has no version in that language", async ({ page }) => {
    await page.goto("/about");
    await page.waitForLoadState("load");
    await expect(page.locator("[data-locale-offer]")).toHaveCount(0);
  });
});

test.describe("the language selector (header)", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name === "mobile", "the header selector is the desktop and tablet one; the mobile menu has its own row"));

  test("works with the keyboard, names languages natively with lang, 44 px targets, and remembers a choice", async ({ page, context }) => {
    await page.goto("/faq");
    const selector = page.locator('details[data-language-selector="header"]');
    const button = selector.locator("summary");
    await expect(button).toHaveAccessibleName("Language: English");
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(selector).toHaveAttribute("open", "");
    const list = selector.getByRole("list", { name: "Language" });
    const links = list.getByRole("link");
    await expect(links).toHaveCount(9);
    const options = await links.evaluateAll((as) =>
      as.map((a) => ({ name: a.textContent?.trim(), lang: a.getAttribute("lang"), href: a.getAttribute("href"), current: a.getAttribute("aria-current"), h: a.getBoundingClientRect().height })),
    );
    expect(options.map((o) => o.name)).toEqual(["English", "Deutsch", "Français", "Nederlands", "Polski", "Italiano", "Español", "Suomi", "Svenska"]);
    expect(options.map((o) => o.lang)).toEqual(["en", "de", "fr", "nl", "pl", "it", "es", "fi", "sv"]);
    expect(options.every((o) => o.h >= 44)).toBe(true);
    expect(options.filter((o) => o.current === "true").map((o) => o.lang)).toEqual(["en"]);
    expect(options.find((o) => o.lang === "fi")?.href).toBe("/fi/faq");
    expect(await seriousViolations(page, 'details[data-language-selector="header"]')).toEqual([]);

    // Tab moves into the list; Escape closes it and gives focus back to the button.
    await page.keyboard.press("Tab");
    await expect(links.first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(selector).not.toHaveAttribute("open", "");
    await expect(button).toBeFocused();

    // Choosing Suomi with the keyboard goes to the Finnish page and remembers the choice.
    await page.keyboard.press("Enter");
    await list.getByRole("link", { name: "Suomi" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/fi\/faq$/);
    expect((await context.cookies()).find((c) => c.name === "sinceai_locale")?.value).toBe("fi");
    await expect(page.locator('details[data-language-selector="header"] summary')).toHaveAccessibleName("Kieli: Suomi");
  });

  test("on a page without translations it says so, in that language, and keeps the visitor on the page", async ({ page, context }) => {
    await page.goto("/about");
    const selector = page.locator('details[data-language-selector="header"]');
    await selector.locator("summary").click();
    const deutsch = selector.getByRole("link", { name: /Deutsch/ });
    await expect(deutsch).toHaveAttribute("href", "/about");
    await expect(deutsch).toContainText("Diese Seite ist noch nicht übersetzt");
    await deutsch.click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(selector).not.toHaveAttribute("open", "");
    expect((await context.cookies()).find((c) => c.name === "sinceai_locale")?.value).toBe("de");
  });

  test("closes on a click elsewhere", async ({ page }) => {
    await page.goto("/faq");
    const selector = page.locator('details[data-language-selector="header"]');
    await selector.locator("summary").click();
    await expect(selector).toHaveAttribute("open", "");
    // Left edge, below the header: outside the list, which opens on the right.
    await page.mouse.click(5, 500);
    await expect(selector).not.toHaveAttribute("open", "");
  });
});

test.describe("the language selector (mobile menu)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("is a row in the menu that opens the list, keyboard and axe clean", async ({ page }) => {
    await page.goto("/faq");
    await page.getByRole("button", { name: "Open menu" }).click();
    const dialog = page.getByRole("dialog", { name: "Navigation menu" });
    const row = dialog.locator('details[data-language-selector="menu"]');
    const summary = row.locator("summary");
    await expect(summary).toContainText("Language");
    await expect(summary).toContainText("English");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(row).toHaveAttribute("open", "");
    const links = row.getByRole("list", { name: "Language" }).getByRole("link");
    await expect(links).toHaveCount(9);
    expect(await links.evaluateAll((as) => as.every((a) => a.getBoundingClientRect().height >= 44 && !!a.getAttribute("lang")))).toBe(true);
    expect(await seriousViolations(page, "#mobile-menu")).toEqual([]);
    await page.keyboard.press("Tab");
    await expect(links.first()).toBeFocused();
  });
});
