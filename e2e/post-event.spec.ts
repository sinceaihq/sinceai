import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { acceptNoCookies } from "./helpers";

/**
 * Since AI Hackathon 2026 ended on 8 November 2026; Since AI Hackathon 2027
 * (15–17 October 2027) takes pre-registrations. These tests keep the public
 * site in that state: nothing still invites people to 2026, and the
 * structured data offers nothing to book for an event that has ended.
 *
 * Pre-registering for 2027 is the intended call to action, so "pre-register"
 * and "pre-registration is open" are allowed everywhere.
 */

/** Wording that only makes sense before or during the 2026 event. */
const STALE =
  /(?<!pre-)registration is (now )?open|apply now|apply (to|for) (since ai )?hackathon 2026|become a volunteer|until since ai hackathon 2026 begins|event is live/i;

const PAGES = [
  "/",
  "/hackathon",
  "/events",
  "/faq",
  "/about",
  "/partners",
  "/for-builders",
  "/projects",
  "/ai-hackathons",
  "/impact",
  "/press",
  "/turku",
  "/europe-ai",
] as const;

/** The eventStatus values schema.org defines. */
const EVENT_STATUSES = [
  "https://schema.org/EventScheduled",
  "https://schema.org/EventCancelled",
  "https://schema.org/EventMovedOnline",
  "https://schema.org/EventPostponed",
  "https://schema.org/EventRescheduled",
];

type Json = Record<string, unknown>;

/** Every schema.org Event on the page, wherever it is nested. */
async function eventsInJsonLd(page: Page): Promise<Json[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const events: Json[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(walk);
    const record = node as Json;
    if (record["@type"] === "Event") events.push(record);
    Object.values(record).forEach(walk);
  };
  blocks.forEach((text) => walk(JSON.parse(text)));
  return events;
}

/** The last instant of an event: a date-only end date is the whole day in Turku (taken generously as UTC+3). */
const endOf = (endDate: string) => Date.parse(endDate.length > 10 ? endDate : `${endDate}T23:59:59+03:00`);

test.describe("after Since AI Hackathon 2026", () => {
  test.beforeEach(async ({ page }) => {
    await acceptNoCookies(page);
    // The wrap-up card (HackathonPopup) has its own test in site.spec.ts; keep it out of the way here.
    await page.addInitScript(() => {
      try {
        localStorage.setItem("hackathon2026_popup_v2", String(Date.now()));
      } catch {}
    });
  });

  for (const route of PAGES) {
    test(`${route} does not advertise the finished event`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

      // Visible copy, including the navbar and the footer.
      expect(await page.locator("body").innerText()).not.toMatch(STALE);

      // Search and social snippets.
      const meta = await page.evaluate(() =>
        ["description", "twitter:description"]
          .map((name) => document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content ?? "")
          .concat(document.querySelector<HTMLMetaElement>('meta[property="og:description"]')?.content ?? "", document.title)
          .join(" | "),
      );
      expect(meta).not.toMatch(STALE);
      expect(meta).not.toMatch(/1,000\+ builders|\bnext: since ai hackathon 2026/i);

      // No link asks anyone to apply, register (other than pre-register for 2027) or volunteer.
      const links = await page.getByRole("link").evaluateAll((els) =>
        els.map((a) => `${(a.textContent ?? "").trim()} ${a.getAttribute("aria-label") ?? ""}`),
      );
      expect(links.filter((name) => /\bapply\b|(?<!pre-)\bregister\b|volunteer/i.test(name))).toEqual([]);

      // Every Event status is a real schema.org value; an event that has ended offers nothing to book.
      for (const event of await eventsInJsonLd(page)) {
        if (event.eventStatus) expect(EVENT_STATUSES).toContain(event.eventStatus);
        if (typeof event.endDate === "string" && endOf(event.endDate) < Date.now()) {
          expect(event).not.toHaveProperty("offers");
          expect(JSON.stringify(event)).not.toMatch(/will be held|InStock|SoldOut/);
        }
      }
    });
  }

  test("home → Events → the 2026 recap, and back by the breadcrumb", async ({ page }) => {
    const mobile = test.info().project.name.includes("mobile");
    await page.goto("/");
    if (mobile) await page.getByRole("button", { name: "Open menu" }).click();
    const nav = mobile
      ? page.getByRole("navigation", { name: "Mobile navigation" })
      : page.getByRole("navigation", { name: "Main navigation" });
    await nav.getByRole("link", { name: "Events", exact: true }).click();
    await expect(page).toHaveURL(/\/events$/);

    const main = page.locator("main");
    await expect(main).toContainText("Concluded");
    await expect(main.getByRole("link", { name: /Pre-register for Since AI 2027 · 15–17 October 2027/ })).toHaveAttribute(
      "href",
      "https://sinceai.app/events/since-ai-2027",
    );
    await main.getByRole("link", { name: /Read the 2026 recap/ }).click();
    await expect(page).toHaveURL(/\/hackathon#recap$/);
    await expect(page.locator("[data-event-status]")).toHaveText(/This event has concluded\. Registration is closed\./);

    await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Events" }).click();
    await expect(page).toHaveURL(/\/events$/);
  });

  test("the Events page lists each hackathon once in its structured data, newest first", async ({ page }) => {
    await page.goto("/events");
    const events = await eventsInJsonLd(page);
    expect(events.map((e) => e.name)).toEqual(["Since AI Hackathon 2027", "Since AI Hackathon 2026", "Since AI Hackathon"]);
    expect(events[1]?.description).toMatch(/took place on 6–8 November 2026/);
    expect(events.map((e) => e.eventStatus)).toEqual(Array(3).fill("https://schema.org/EventScheduled"));

    const lists = (await page.locator('script[type="application/ld+json"]').allTextContents())
      .map((t) => JSON.parse(t) as Json)
      .filter((d) => d["@type"] === "ItemList");
    expect(lists).toHaveLength(1);
    const ids = (lists[0].itemListElement as { item: { "@id": string } }[]).map((i) => i.item["@id"]);
    expect(ids).toEqual(events.map((e) => e["@id"]));
  });

  test("the FAQ describes Hackathon 2026 as past and names the 2027 dates", async ({ page }) => {
    await page.goto("/faq");
    await expect(page.getByRole("heading", { name: "When and where was Since AI Hackathon 2026?" })).toBeVisible();
    const jsonLd = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
    expect(jsonLd).toContain("Since AI Hackathon 2027, is on 15–17 October 2027");
    expect(jsonLd).not.toMatch(/takes place November 6 to 8|targets 1,000\+/);
  });

  for (const route of ["/", "/hackathon", "/events"] as const) {
    test(`${route} has no WCAG 2.1 A/AA violations that axe can detect`, async ({ page }) => {
      await page.goto(route, { waitUntil: "networkidle" });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});
