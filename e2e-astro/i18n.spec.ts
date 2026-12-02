import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { formatDateRange } from "../astro/src/lib/i18n-format";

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

/** The language a screen reader uses for an element: its nearest lang attribute. */
const effectiveLang = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => el.closest("[lang]")?.getAttribute("lang"));

/** Shows the wrap-up card the way a visitor does: by scrolling a third of the page. */
async function showCard(page: Page) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator("aside[aria-labelledby='hackathon-popup-title']")).toBeVisible();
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
      // The shell is in the page's language too: no part of it is marked English any more.
      for (const part of ["header[data-site-header]", "#mobile-menu", "footer", "[data-cookie-banner]"]) {
        expect(await effectiveLang(page, part), part).toBe(t.code);
      }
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

  test("is not shown on a draft translation, whose own notice already links the English text", async ({ page }) => {
    // An English-preferring browser on a draft German page: the draft notice says it and links /faq;
    // a floating offer on top of it would only repeat it.
    await page.goto("/de/faq");
    await page.waitForLoadState("load");
    await expect(page.locator("[data-draft-notice]")).toBeVisible();
    await expect(page.locator("[data-draft-notice] a")).toHaveAttribute("href", "/faq");
    await expect(page.locator("[data-locale-offer]")).toHaveCount(0);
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

test.describe("the translated shell (/de/faq)", () => {
  test("header, menu, footer, cookie banner and wrap-up card are German and carry lang=de", async ({ page }) => {
    await page.goto("/de/faq");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    const header = page.locator("header[data-site-header]");
    // Translated labels are longer: the inline navigation starts at 1024 px on translated pages.
    if ((page.viewportSize()?.width ?? 0) < 1024) {
      await expect(header.getByRole("button", { name: "Menü öffnen" })).toBeVisible();
      await expect(header.getByRole("navigation", { name: "Hauptnavigation" })).toBeHidden();
    } else {
      const nav = header.getByRole("navigation", { name: "Hauptnavigation" });
      await expect(nav.getByRole("link")).toHaveText(["Hackathon", "Builder", "Partner", "Über uns", "Kontakt"]);
      // A page that exists only in English is linked as English.
      await expect(nav.getByRole("link", { name: "Über uns" })).toHaveAttribute("href", "/about");
      await expect(nav.getByRole("link", { name: "Über uns" })).toHaveAttribute("hreflang", "en");
      await expect(header.getByRole("link", { name: /Vorregistrierung 2027/ })).toBeVisible();
    }
    const footer = page.locator("footer");
    await expect(footer).toContainText("Ein globales, umsetzungsorientiertes KI-Innovationsökosystem");
    await expect(footer).toContainText("Since AI ry ist ein eingetragener gemeinnütziger Verein in Finnland · Organisationskennung 3593920-2");
    await expect(footer).toContainText("Alle Rechte vorbehalten.");
    // The FAQ exists in German: the footer links it, not the English page.
    await expect(footer.getByRole("link", { name: "FAQ", exact: true })).toHaveAttribute("href", "/de/faq");
    await expect(footer.getByRole("link", { name: "Datenschutzerklärung" })).toHaveAttribute("href", "/privacy");
    const banner = page.locator("[data-cookie-banner]");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Wir verwenden Analyse- und Werbe-Cookies");
    await expect(banner.getByRole("button")).toHaveText(["Ablehnen", "Akzeptieren"]);
    await showCard(page);
    const card = page.getByRole("complementary", { name: "Since AI Hackathon 2026" });
    await expect(card).toContainText("Beendet · 6.–8. Nov. 2026 · Turku");
    await expect(card.getByRole("button", { name: "Rückblick auf den Since AI Hackathon 2026 schließen" })).toBeVisible();
    await expect(card.getByRole("link", { name: "Rückblick lesen" })).toHaveAttribute("href", "/hackathon#recap");
    for (const part of ["header[data-site-header]", "#mobile-menu", "footer", "[data-cookie-banner]", "aside[aria-labelledby='hackathon-popup-title']"]) {
      expect(await effectiveLang(page, part), part).toBe("de");
    }
    // The only English marker left in the shell is the selector's "English" option.
    expect(await page.locator("header [lang='en'], #mobile-menu [lang='en'], footer [lang='en'], [data-cookie-banner] [lang='en']").evaluateAll((els) => els.map((e) => e.textContent?.trim()))).toEqual(
      ["English", "English"],
    );
  });

  test("the consent choice is the same in every language: declining on /de/faq holds on /faq", async ({ page }) => {
    await page.goto("/de/faq");
    await page.getByRole("button", { name: "Ablehnen" }).click();
    await expect(page.locator("[data-cookie-banner]")).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem("cookie_consent"))).toBe("denied");
    await page.goto("/faq");
    await page.waitForLoadState("load");
    await expect(page.locator("[data-cookie-banner]")).toBeHidden();
  });

  test("keyboard and axe: the cookie banner and card are reachable and clean", async ({ page }) => {
    await page.goto("/de/faq");
    await showCard(page);
    const card = page.locator("aside[aria-labelledby='hackathon-popup-title']");
    await page.evaluate(() => document.fonts.ready);
    expect(await seriousViolations(page, "footer")).toEqual([]);
    expect(await seriousViolations(page, "[data-cookie-banner]")).toEqual([]);
    expect(await seriousViolations(page, "aside[aria-labelledby='hackathon-popup-title']")).toEqual([]);
    // The cookie buttons and the card's links are in the tab order.
    await page.getByRole("button", { name: "Ablehnen" }).focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Akzeptieren" })).toBeFocused();
    await card.getByRole("button", { name: /schließen/ }).focus();
    await page.keyboard.press("Tab");
    await expect(card.getByRole("link", { name: /Anmelden/ })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(card).toHaveCount(0);
  });

  test.describe("mobile menu", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("opens and closes with the keyboard in German, axe clean", async ({ page }) => {
      await page.goto("/de/faq");
      const opener = page.getByRole("button", { name: "Menü öffnen" });
      await opener.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Navigationsmenü" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Menü schließen" })).toBeFocused();
      const nav = dialog.getByRole("navigation", { name: "Mobile Navigation" });
      await expect(nav.getByRole("link", { name: "FAQ" })).toHaveAttribute("aria-current", "page");
      await expect(nav.getByRole("link", { name: "FAQ" })).toHaveAttribute("href", "/de/faq");
      await expect(dialog.getByRole("link", { name: /Für Since AI 2027 vorregistrieren/ })).toBeVisible();
      await expect(dialog.getByRole("link", { name: /Teilnehmende am Hackathon 2026: anmelden/ })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(await seriousViolations(page, "#mobile-menu")).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
    });
  });
});

test.describe("the translated shell at 320 px", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  // Every language; de, fi and pl carry the longest words.
  for (const code of TRANSLATED.filter((t) => t.path.endsWith("/faq")).map((t) => t.code)) {
    test(`/${code}/faq: no overflow with the cookie banner, the card and the menu open`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "one run is enough; it sets the width itself");
      await page.goto(`/${code}/faq`);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator("[data-cookie-banner]")).toBeVisible();
      await showCard(page);
      const overflow = () =>
        page.evaluate(() => {
          const over = document.documentElement.scrollWidth - window.innerWidth;
          const wide = [...document.querySelectorAll("header *, #mobile-menu *, footer *, [data-cookie-banner] *, aside[aria-labelledby='hackathon-popup-title'] *")]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && (r.right > window.innerWidth + 0.5 || r.left < -0.5) && !el.closest(".sr-only") && getComputedStyle(el).position !== "absolute";
            })
            .map((el) => `${el.tagName.toLowerCase()}: ${el.textContent?.trim().slice(0, 40)}`);
          // A word too long for its box spills over its neighbour even when the page does not scroll.
          const spilled = [...document.querySelectorAll("footer a, footer p, #mobile-menu a, #mobile-menu summary, [data-cookie-banner] p, [data-cookie-banner] button, aside[aria-labelledby='hackathon-popup-title'] a")]
            .filter((el) => el.getBoundingClientRect().width > 0 && el.scrollWidth > el.clientWidth + 1)
            .map((el) => `${el.tagName.toLowerCase()}: ${el.textContent?.trim().slice(0, 40)}`);
          return { over, wide: [...wide, ...spilled] };
        });
      expect(await overflow()).toEqual({ over: 0, wide: [] });
      await page.keyboard.press("Escape");
      await page.locator("header [data-menu-open]").click();
      await expect(page.locator("#mobile-menu")).toBeVisible();
      expect(await overflow()).toEqual({ over: 0, wide: [] });
    });
  }
});

/** Words too long for their box, or boxes past the viewport, inside the page's own content. */
const contentOverflow = (page: Page) =>
  page.evaluate(() => {
    const over = document.documentElement.scrollWidth - window.innerWidth;
    const wide = [...document.querySelectorAll("main *")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.right > window.innerWidth + 0.5 || r.left < -0.5) && !el.closest(".sr-only") && getComputedStyle(el).position !== "absolute";
      })
      .map((el) => `${el.tagName.toLowerCase()}: ${el.textContent?.trim().slice(0, 40)}`);
    const spilled = [...document.querySelectorAll("main h1, main h2, main h3, main p, main a, main li, main span, main div")]
      .filter((el) => el.getBoundingClientRect().width > 0 && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === "visible" && !el.closest(".sr-only"))
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()))
      .map((el) => `${el.tagName.toLowerCase()}: ${el.textContent?.trim().slice(0, 40)}`);
    return { over, wide: [...wide, ...spilled] };
  });

test.describe("translated /events and /partners", () => {
  // The visitor's zone must not move a date: the dates are Helsinki dates, rendered on the server.
  test.use({ timezoneId: "Pacific/Kiritimati" });

  test("/de/events: German, a noindex draft, and the same dates as the English page", async ({ page }) => {
    await page.goto("/events");
    const englishDates = await page.locator("main span.text-sm.font-medium").evaluateAll((els) => els.map((e) => e.textContent?.trim()).filter((t) => /\d{4}$/.test(t ?? "")));
    expect(englishDates).toEqual(["November 6-8, 2026", "November 21–23, 2025"]);
    const englishPartners = await page.locator("main span.rounded-full").allTextContents();

    await page.goto("/de/events");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
    await expect(page.locator("link[hreflang]")).toHaveCount(0);
    await expect(page.locator("[data-draft-notice] a")).toHaveAttribute("href", "/events");
    await expect(page.locator("main")).toContainText("Hochkarätige Hackathons und Meetups für Builder, die liefern.");
    await expect(page.getByRole("link", { name: "Rückblick auf 2026 lesen" })).toHaveAttribute("href", "/hackathon#recap");
    // The same two events on the same days (6–8 November 2026, 21–23 November 2025), written in German.
    const dates = page.locator("[data-event-dates]");
    expect(await dates.evaluateAll((els) => els.map((e) => e.getAttribute("data-event-dates")))).toEqual(["2026-11-06/2026-11-08", "2025-11-21/2025-11-23"]);
    expect((await dates.allTextContents()).map((t) => t.trim())).toEqual([
      formatDateRange("2026-11-06T15:00:00+02:00", "2026-11-08T15:30:00+02:00", "de", "Europe/Helsinki"),
      formatDateRange("2025-11-21", "2025-11-23", "de", "Europe/Helsinki"),
    ]);
    expect((await dates.allTextContents()).map((t) => t.trim())).toEqual(["6.–8. November 2026", "21.–23. November 2025"]);
    await expect(page.locator("main")).toContainText("EduCity, Turku, Finnland");
    await expect(page.locator("main")).toContainText("10.000+ €");
    // Event and partner names stay as they are.
    await expect(page.locator("main h2")).toHaveText("Since AI Hackathon 2026");
    expect(await page.locator("main span.rounded-full").allTextContents()).toEqual(englishPartners);
  });

  test("/fi/partners: Finnish, a noindex draft, partner names as in English", async ({ page }) => {
    await page.goto("/partners");
    const strip = (alts: (string | null)[]) => alts.map((a) => a?.replace(/ logo — Since AI partner$/, "").replace(/^Logo: | — Since AI -kumppani$/g, ""));
    const englishLogos = strip(await page.locator("main img[alt]").evaluateAll((els) => els.map((e) => e.getAttribute("alt"))));

    await page.goto("/fi/partners");
    await expect(page.locator("html")).toHaveAttribute("lang", "fi");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
    await expect(page.locator("link[hreflang]")).toHaveCount(0);
    await expect(page.locator("[data-draft-notice] a")).toHaveAttribute("href", "/partners");
    await expect(page.locator("h1")).toContainText("Ryhdy Since AI:n");
    await expect(page.locator("main h3", { hasText: "Strategiset kumppanit" })).toBeVisible();
    await expect(page.locator("main")).toContainText("10 000+");
    expect(strip(await page.locator("main img[alt]").evaluateAll((els) => els.map((e) => e.getAttribute("alt"))))).toEqual(englishLogos);
    expect(await page.locator("[data-challenge-partner]").evaluateAll((els) => els.map((e) => e.getAttribute("data-challenge-partner")))).toEqual(["Kongsberg", "Sandvik", "Valmet", "ElevenLabs"]);
    await expect(page.getByRole("link", { name: "Research to Market -ohjelman kautta" })).toHaveAttribute("hreflang", "en");
  });

  test("the translated shell links /<code>/events and /<code>/partners", async ({ page }) => {
    for (const code of ["de", "fi"]) {
      await page.goto(`/${code}/faq`);
      const footer = page.locator("footer");
      const events = footer.locator(`a[href="/${code}/events"]`);
      const partners = footer.locator(`a[href="/${code}/partners"]`);
      await expect(events).toHaveCount(1);
      await expect(partners).toHaveCount(1);
      await expect(events).not.toHaveAttribute("hreflang", /.*/);
      await expect(page.locator(`#mobile-menu nav a[href="/${code}/events"]`)).toHaveCount(1);
      await expect(page.locator(`header nav[aria-label="${code === "de" ? "Hauptnavigation" : "Päänavigaatio"}"] a[href="/${code}/partners"]`)).toHaveCount(1);
    }
    // On the page itself, the menu marks it as current.
    await page.goto("/de/events");
    await expect(page.locator('#mobile-menu nav a[href="/de/events"]')).toHaveAttribute("aria-current", "page");
    await page.goto("/fi/partners");
    await expect(page.locator('header nav[aria-label="Päänavigaatio"] a[href="/fi/partners"]')).toHaveAttribute("aria-current", "page");
  });

  test.describe("a German browser", () => {
    test.use({ locale: "de-DE" });
    test("on /events is offered /de/events, and stays on /events", async ({ page }) => {
      await page.goto("/events");
      await expect(page).toHaveURL(/\/events$/);
      await expect(page.getByRole("link", { name: "Auf Deutsch lesen" })).toHaveAttribute("href", "/de/events");
    });
  });
});

test.describe("translated /events and /partners at 320 px", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  // German, Finnish and Polish carry the longest words.
  for (const code of ["de", "fi", "pl"]) {
    for (const p of ["events", "partners"]) {
      test(`/${code}/${p}: no overflow and no spilled word, axe clean`, async ({ page }, info) => {
        test.skip(info.project.name !== "desktop", "one run is enough; it sets the width itself");
        await page.goto(`/${code}/${p}`);
        await page.evaluate(() => document.fonts.ready);
        expect(await contentOverflow(page)).toEqual({ over: 0, wide: [] });
        expect(await seriousViolations(page, "main")).toEqual([]);
      });
    }
  }
});
