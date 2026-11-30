import { expect, test } from "@playwright/test";
import { acceptNoCookies, horizontalOverflow, watchConsole } from "./helpers";
import { CITIES } from "../lib/ecosystem-cities.generated";

/**
 * Regression guard for the public SinceAI.ai pages: the Field Guide and its 3D
 * campus must never break or slow down the normal site.
 */
const SITE_ROUTES = [
  "/",
  "/about",
  "/ai-hackathons",
  "/blog",
  "/blog/ai-hackathon-project-ideas",
  "/code-of-conduct",
  "/contact",
  "/europe-ai",
  "/events",
  "/faq",
  "/finland-ai",
  "/for-builders",
  "/hackathon",
  "/impact",
  "/partners",
  "/press",
  "/privacy",
  "/production-support",
  "/projects",
  "/research-to-market",
  "/resources",
  "/terms",
  "/turku",
] as const;

test.describe("public site", () => {
  for (const route of SITE_ROUTES) {
    test(`${route} — 200, indexable, no console errors, no overflow, no 3D`, async ({ page }) => {
      await acceptNoCookies(page);
      // The Hackathon 2026 wrap-up card waits for engagement; it is covered by its own test below.
      await page.addInitScript(() => {
        try {
          localStorage.setItem("hackathon2026_popup_v2", String(Date.now()));
        } catch {}
      });
      const problems = watchConsole(page);
      const origin = new URL(test.info().project.use.baseURL ?? "http://localhost").origin;
      page.on("response", (r) => {
        if (r.status() >= 400 && new URL(r.url()).origin === origin) problems.push(`http ${r.status()} ${r.url()}`);
      });
      const response = await page.goto(route, { waitUntil: "networkidle" });
      expect(response?.status()).toBe(200);
      expect(response?.headers()["x-robots-tag"] ?? "").not.toContain("noindex");
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      // Search and social snippets: a share image on every page, and a title and
      // description short enough that Google shows them whole.
      const meta = await page.evaluate(() => ({
        title: document.title,
        description: document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content ?? "",
        og: document.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content ?? "",
        twitter: document.querySelector<HTMLMetaElement>('meta[name="twitter:image"]')?.content ?? "",
        canonical: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? "",
      }));
      expect(meta.og).toMatch(/^https:\/\//);
      expect(meta.twitter).toMatch(/^https:\/\//);
      expect(meta.canonical).toMatch(/^https:\/\/sinceai\.ai/);
      expect(meta.description.length).toBeGreaterThan(50);
      expect(meta.description.length).toBeLessThanOrEqual(165);
      expect(meta.title.length).toBeLessThanOrEqual(route.startsWith("/blog/") ? 80 : 60);
      // three.js and the campus twin load only on the guide, on demand.
      const heavy = await page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .map((e) => e.name)
          .filter((n) => /assets\/guide\/3d|three\.module|\/twin/i.test(n)),
      );
      expect(heavy).toEqual([]);
      expect(problems).toEqual([]);
    });
  }

  test("merged pages answer with permanent redirects to their canonical page", async ({ request, page }) => {
    for (const [from, to] of [
      ["/stats", "/impact"],
      ["/european-ai", "/europe-ai#open-source"],
    ]) {
      const res = await request.get(from, { maxRedirects: 0 });
      expect(res.status(), from).toBe(308);
      expect(new URL(res.headers()["location"], "http://x").pathname + (to.includes("#") ? "#" + to.split("#")[1] : "")).toBe(to);
    }
    await acceptNoCookies(page);
    await page.addInitScript(() => {
      try {
        localStorage.setItem("hackathon2026_popup_v2", String(Date.now()));
      } catch {}
    });
    await page.goto("/impact");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Impact & numbers");
    await expect(page.getByRole("heading", { name: "Events to date" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "From hackathon to production" })).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/72 hours/);
    await page.goto("/european-ai");
    await expect(page).toHaveURL(/\/europe-ai#open-source$/);
    await expect(page.locator("#open-source")).toBeInViewport();
  });

  test("the hackathon page shows the complete six-judge panel", async ({ page }) => {
    await acceptNoCookies(page);
    await page.addInitScript(() => {
      try {
        localStorage.setItem("hackathon2026_popup_v2", String(Date.now()));
      } catch {}
    });
    await page.goto("/hackathon", { waitUntil: "networkidle" });
    const panel = page.getByRole("region", { name: "Meet the judges." });
    await panel.scrollIntoViewIfNeeded();
    const cards = panel.getByRole("listitem");
    await expect(cards).toHaveCount(6);
    await expect(cards.nth(0)).toContainText("Sarita Runeberg");
    await expect(cards.nth(0)).toContainText("Chief Executive Officer");
    await expect(cards.nth(1)).toContainText("Niko Elers");
    await expect(cards.nth(1)).toContainText("Investment Director");
    await expect(cards.nth(2)).toContainText("Tuomas Mäkilä");
    await expect(cards.nth(2)).toContainText("Associate Professor, Software Engineering");
    await expect(cards.nth(3)).toContainText("Rasmus Harmaala");
    await expect(cards.nth(3)).toContainText("Deep Tech Investor & Founder");
    await expect(cards.nth(4)).toContainText("Chandra Challagonda");
    await expect(cards.nth(4)).toContainText("CEO of FIWARE Foundation & Group DPO at Adfinis AG");
    await expect(cards.nth(4)).toContainText("FIWARE Foundation");
    await expect(cards.nth(5)).toContainText("Matyas Karel Stoch");
    await expect(cards.nth(5)).toContainText("Founding Engineer");
    await expect(cards.nth(5)).toContainText("Cloudroom");
    await expect(panel).not.toContainText("Judge to be announced");
    for (const name of [/Sarita Runeberg/, /Niko Elers/, /Tuomas Mäkilä/, /Rasmus Harmaala/, /Chandra Challagonda/, /Matyas Karel Stoch/]) {
      const portrait = panel.getByRole("img", { name });
      await expect(portrait).toBeVisible();
      await portrait.scrollIntoViewIfNeeded();
      await expect
        .poll(() => portrait.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
        .toBe(true);
    }
    await expect(panel.getByRole("link", { name: /Voima Ventures/ })).toHaveAttribute("href", "https://voimaventures.com/");
    await expect(panel.getByRole("link", { name: /Tuomas Mäkilä on LinkedIn/ })).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/mckila/",
    );
    await expect(panel.getByRole("link", { name: /Tuomas Mäkilä on Google Scholar/ })).toHaveAttribute(
      "href",
      "https://scholar.google.com/citations?user=fhE_eJYAAAAJ",
    );
    await expect(panel.getByRole("link", { name: /^Inovexus/ })).toHaveAttribute("href", "https://inovexus.com/");
    await expect(panel.getByRole("link", { name: /Rasmus Harmaala on LinkedIn/ })).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/rasmus-harmaala/",
    );
    await expect(panel.getByRole("link", { name: /^FIWARE Foundation/ })).toHaveAttribute("href", "https://fiware.org/");
    await expect(panel.getByRole("link", { name: /Chandra Challagonda on LinkedIn/ })).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/challagonda/",
    );
    await expect(panel.getByRole("link", { name: /^Cloudroom/ })).toHaveAttribute("href", "https://www.cloudroom.dev/");
    await expect(panel.getByRole("link", { name: /Matyas Karel Stoch on LinkedIn/ })).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/matyas-stoch-a77328389/",
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const boxes = await cards.evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { top: Math.round(r.top), left: r.left, right: r.right, height: Math.round(r.height) };
      }),
    );
    if (test.info().project.name.includes("mobile")) {
      // One column: every card starts below the previous one.
      for (let i = 1; i < boxes.length; i++) expect(boxes[i]!.top).toBeGreaterThan(boxes[i - 1]!.top);
    } else {
      // Desktop: two even rows of three, every card in a row at the same height.
      expect(new Set(boxes.slice(0, 3).map((b) => b.top)).size).toBe(1);
      expect(new Set(boxes.slice(3).map((b) => b.top)).size).toBe(1);
      expect(boxes[3]!.top).toBeGreaterThan(boxes[0]!.top);
      expect(boxes[3]!.left).toBe(boxes[0]!.left);
      expect(new Set(boxes.slice(0, 3).map((b) => b.height)).size).toBe(1);
      expect(new Set(boxes.slice(3).map((b) => b.height)).size).toBe(1);
    }
    for (const box of boxes) expect(box.right).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  test("the hackathon page names sinceai.app for submissions and does not rule out slide decks", async ({ page }) => {
    await acceptNoCookies(page);
    await page.goto("/hackathon");
    const main = page.locator("main");
    await expect(main).not.toContainText("No slide decks");
    await expect(main).toContainText("a slide deck is optional, never a substitute");
    // Selection is in the app, 15:00–17:30 (guide v1.2), and every challenge partner is named.
    await expect(main).toContainText("selected one of 15 company challenges in sinceai.app between 15:00 and 17:30");
    await expect(main).not.toContainText("at the 17:00 opening");
    await expect(main).toContainText("Fonecta, Europress and TrustED");
    await expect(main).not.toContainText(/to be announced/i);
    await expect(main).toContainText("€50,000+");
    await expect(main).not.toContainText(/€50,000(?!\+)/);
    // Google is not a 2026 compute partner (its event credits were revoked); LUMI is for eligible participants.
    await expect(main).not.toContainText("Google and LUMI provide");
    await expect(main.getByRole("link", { name: /Google — Since AI Hackathon 2026 infrastructure partner/ })).toHaveCount(0);
    await expect(main).toContainText("gave eligible, pre-registered participants access to the LUMI");
    await expect(main).toContainText("the official submission platform, not Devpost");
    await expect(main).toContainText("AI-assisted development was permitted and encouraged");
  });

  test("the awards FAQ answer links to Optional awards; its JSON-LD answer stays plain text", async ({ page }) => {
    await acceptNoCookies(page);
    await page.goto("/hackathon");
    const item = page.locator("details.faq-item").filter({ hasText: "Were there prizes besides the company challenges?" });
    await item.locator("summary").click();
    await expect(item.getByRole("link", { name: "Optional awards in the Field Guide" })).toHaveAttribute(
      "href",
      "/hackathon-2026/guide/resources#awards",
    );
    const jsonLd = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
    expect(jsonLd).toContain("under Optional awards.");
    expect(jsonLd).not.toContain("Optional awards in the Field Guide");
  });

  test("the footer links the Hugging Face organisation and the JSON-LD lists it", async ({ page }) => {
    await acceptNoCookies(page);
    await page.goto("/");
    const link = page.locator("footer").getByRole("link", { name: /Hugging Face/ });
    await expect(link).toHaveAttribute("href", "https://huggingface.co/sinceaihq");
    await expect(link).toHaveAttribute("target", "_blank");
    const jsonLd = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
    expect(jsonLd).toContain("https://huggingface.co/sinceaihq");
  });

  test("the Hackathon 2026 wrap-up waits for engagement, never blocks the page, and stays closed", async ({ page }) => {
    await acceptNoCookies(page);
    await page.goto("/");
    const card = page.getByRole("complementary", { name: "Since AI Hackathon 2026" });
    // Not on arrival: no modal, no announcement until the visitor engages.
    await page.waitForTimeout(3000);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(card).toHaveCount(0);
    // After scrolling a third of the page it appears, and the page still scrolls.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.5));
    await expect(card).toBeVisible({ timeout: 10_000 });
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 300);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    // The event has concluded: the card sends participants to the platform, never to sign-up or a private album.
    await expect(card.getByRole("link", { name: /^Sign in/ })).toHaveAttribute("href", "https://sinceai.app/dashboard");
    await expect(card.getByRole("link", { name: "Read the recap" })).toHaveAttribute("href", "/hackathon#recap");
    await expect(card.getByRole("link", { name: /Apply/ })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(card).toHaveCount(0);
    await page.reload();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.5));
    await page.waitForTimeout(1500);
    await expect(card).toHaveCount(0);
  });

  test("the ecosystem map is in the first screen and names the city under the pointer", async ({ page }) => {
    await acceptNoCookies(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const hero = page.locator("section[aria-labelledby=hero-title]");
    await expect(hero.getByRole("heading", { level: 1 })).toHaveText("Where frontier AI becomes shipped products.");
    const map = hero.getByRole("img", { name: /World map of the Since AI ecosystem/ });
    await expect(map).toBeVisible();
    // A dozen paths, not thousands of nodes.
    expect(await map.locator("path").count()).toBeLessThan(20);
    // Most of the map is above the fold.
    const box = (await map.boundingBox())!;
    expect(box.y).toBeLessThan(600);
    await expect(hero.getByText("Turku, Finland")).toBeVisible();
    await expect(hero.getByText("HQ", { exact: true })).toBeVisible();

    // Hovering London's dot labels it with the city and the country.
    const canvas = hero.locator(".eco-map-canvas");
    const at = await page.evaluate(() => {
      const svg = document.querySelector(".eco-map-canvas svg")!;
      const r = svg.getBoundingClientRect();
      const [cols, rows] = svg.getAttribute("viewBox")!.split(" ").slice(2).map(Number);
      return { r: { x: r.x, y: r.y, w: r.width, h: r.height }, cols, rows };
    });
    const london = CITIES.find((c) => c[0] === "London")!;
    await page.mouse.move(at.r.x + ((london[2] + 0.5) / at.cols) * at.r.w, at.r.y + ((london[3] + 0.5) / at.rows) * at.r.h);
    const tip = canvas.locator(".eco-tip");
    await expect(tip).toContainText("London");
    await expect(tip).toContainText("United Kingdom");
  });

  test("the hero keeps the hackathon out of the headline and offers the community channels", async ({ page }) => {
    await acceptNoCookies(page);
    await page.goto("/");
    const hero = page.locator("section[aria-labelledby=hero-title]");
    await expect(hero.getByRole("link", { name: /Since AI Hackathon 2026/ })).toHaveCount(0);
    await expect(hero.getByRole("link", { name: /Join Since AI/ }).first()).toBeVisible();
    for (const name of [/Discord/, /Telegram/]) expect(await hero.getByRole("link", { name }).count()).toBeGreaterThan(0);
    // The brand does not put a light on these countries.
    for (const n of ["Russia", "Belarus", "Iran", "North Korea"]) expect(CITIES.some((c) => c[1] === n)).toBe(false);
  });

  test("Google Analytics stays off the critical path until the visitor engages", async ({ page }) => {
    const gtagRequests: string[] = [];
    await page.route(/googletagmanager\.com\/gtag\/js/, (route) => {
      gtagRequests.push(route.request().url());
      return route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
    });
    await acceptNoCookies(page);
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(2000);
    expect(gtagRequests).toHaveLength(0);
    // The page view is queued at once, so nothing is lost while gtag.js waits.
    const queued = await page.evaluate(() =>
      ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? []).some((e) => e[0] === "config"),
    );
    expect(queued).toBe(true);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => gtagRequests.length, { timeout: 5000 }).toBe(1);
    expect(gtagRequests[0]).toContain("id=G-");
  });

  test("the favicon is the small multi-size icon, not a full-size PNG", async ({ request }) => {
    const res = await request.get("/favicon.ico");
    expect(res.status()).toBe(200);
    const body = await res.body();
    // ICO header (reserved 0, type 1), and small enough to decode instantly on a phone.
    expect([...body.subarray(0, 4)]).toEqual([0, 0, 1, 0]);
    expect(body.length).toBeLessThan(40_000);
  });

  test("blog Open Graph images render", async ({ request }) => {
    for (const q of ["", "?slug=ai-hackathon-project-ideas"]) {
      const res = await request.get(`/api/og/blog${q}`);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("image/png");
      expect((await res.body()).byteLength).toBeGreaterThan(5000);
    }
  });

  test("sitemap and robots are served", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain("<urlset");
    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
  });
});

test.describe("hackathon 2026 page", () => {
  test("shows the concluded event: no countdown or Apply CTA, a recap and the participant portal", async ({ page }) => {
    await acceptNoCookies(page);
    await page.goto("/hackathon", { waitUntil: "networkidle" });
    const main = page.locator("main");
    await expect(page.locator("[data-event-status]")).toHaveText(/This event has concluded\. Registration is closed\./);
    await expect(main).not.toContainText(/Registration is open|Apply now|until Since AI Hackathon 2026 begins|1,000\+ builders/);
    await expect(main.locator('a[href="https://sinceai.app/sign-up"]')).toHaveCount(0);
    await expect(main).not.toContainText(/drive\.google|docs\.google/);
    expect(await main.locator('a[href*="drive.google"], a[href*="docs.google"]').count()).toBe(0);

    const recap = page.getByRole("region", { name: "Thank you for building with us." });
    await expect(recap).toContainText("6–8 November 2026");
    await expect(recap).toContainText("Sign in to sinceai.app for your photos, feedback survey and next steps.");
    await expect(recap.getByRole("link", { name: /Sign in to sinceai\.app/ })).toHaveAttribute("href", "https://sinceai.app/dashboard");
    await expect(recap.getByRole("link", { name: /Pre-register for Since AI 2027/ })).toHaveAttribute(
      "href",
      "https://sinceai.app/events/since-ai-2027",
    );
    await expect(recap.getByRole("link", { name: "builders@sinceai.fi" })).toHaveAttribute("href", "mailto:builders@sinceai.fi");
    await expect(recap.getByRole("link", { name: /Join Discord/ })).toHaveAttribute("href", "https://discord.gg/vMWdrVUPws");
    await expect(recap.getByRole("link", { name: /Field Guide archive/ })).toHaveAttribute("href", "/hackathon-2026/guide");
    // Mentoring for selected top teams only — never a promise of funding or investment.
    await expect(recap).toContainText("two months of development and commercialisation mentoring");
    await expect(recap).not.toContainText(/funding|investment/i);
    // No highlight photos until the media owner has approved them.
    await expect(recap.getByRole("list", { name: /Highlights/ })).toHaveCount(0);

    // Old links to the registration anchor still land on the page.
    await expect(page.locator("#registration")).toContainText("Registration is closed.");
    await page.goto("/hackathon#recap");
    await expect(recap).toBeInViewport();
  });

  test("the navbar and the homepage send visitors to 2027 pre-registration, not the closed 2026 sign-up", async ({ page }) => {
    await acceptNoCookies(page);
    await page.addInitScript(() => {
      try {
        localStorage.setItem("hackathon2026_popup_v2", String(Date.now()));
      } catch {}
    });
    await page.goto("/");
    await expect(page.locator("body")).not.toContainText(/Apply for Hackathon 2026|Apply now/);
    const feature = page.locator("section[aria-labelledby=home-hackathon-title]");
    await expect(feature.getByRole("link", { name: "Read the recap" })).toHaveAttribute("href", "/hackathon#recap");
    await expect(feature.getByRole("link", { name: /Participants: sign in/ })).toHaveAttribute("href", "https://sinceai.app/dashboard");
    await expect(page.locator("section[aria-labelledby=home-cta-title]").getByRole("link", { name: /Pre-register for Since AI 2027/ })).toHaveAttribute(
      "href",
      "https://sinceai.app/events/since-ai-2027",
    );
    await page.goto("/events");
    await expect(page.locator("main")).toContainText("Concluded");
    await expect(page.locator("main")).not.toContainText("Upcoming");
  });

  test("carries the MLH 2027 Trust Badge, both codes of conduct and the 26 Oct 2026 roster", async ({ page }) => {
    await acceptNoCookies(page);
    await page.addInitScript(() => {
      try {
        localStorage.setItem("hackathon2026_popup_v2", String(Date.now()));
      } catch {}
    });
    await page.goto("/hackathon");
    const badge = page.locator("#mlh-trust-badge");
    await expect(badge).toBeVisible();
    await expect(badge).toHaveAttribute("href", /^https:\/\/mlh\.io\/.*2027-season/);
    await expect(badge.locator("img")).toHaveAttribute("src", /trust-badge\/2027\/mlh-trust-badge-2027-white\.svg$/);
    await expect(badge.locator("img")).toHaveAttribute("alt", "Major League Hacking 2027 Hackathon Season");
    // The badge never covers the eyebrow or headline text (it is absolutely positioned in the hero).
    const overlaps = await page.evaluate(() => {
      const b = document.getElementById("mlh-trust-badge")!.getBoundingClientRect();
      const hero = document.getElementById("hackathon-hero")!;
      const texts = [hero.querySelector("h1")!, hero.querySelector("h1")!.previousElementSibling!];
      return texts.flatMap((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return [...range.getClientRects()].filter(
          (r) => r.width > 0 && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top,
        ).length;
      });
    });
    expect(overlaps.reduce((a, n) => a + n, 0)).toBe(0);
    await expect(page.getByRole("link", { name: /MLH Code of Conduct/ })).toHaveAttribute(
      "href",
      "https://github.com/MLH/mlh-policies/blob/main/code-of-conduct.md",
    );
    const main = await page.locator("main").innerText();
    expect(main).not.toMatch(/MLH 2026 season|2026 Season Member Event/i);
    for (const name of ["Fonecta", "Lindström", "Business Turku", "FORCIT Group", "€5,000 prize pot"]) expect(main).toContain(name);
    expect(main).not.toContain("same cash prize");
    // Volunteer applications closed with the event.
    await expect(page.locator("[data-volunteer-cta]")).toHaveCount(0);
    // Former 2026 names appear only in the 2025 edition paragraph.
    const without2025 = main.replace(/The inaugural Since AI Hackathon[\s\S]*?72 hours\./, "");
    for (const name of ["Revvity", "Bo LKV", "Saarioinen", "Sandvik", "Kongsberg"]) expect(without2025).not.toContain(name);
    // The 2026 programme runs Friday 15:00 to Sunday 15:30 — the 72-hour format belongs to 2025 only.
    expect(without2025).not.toMatch(/72[\s-]*(h\b|hours?)/i);
    await expect(page.getByText("To be announced", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^TrustED — Since AI Hackathon 2026 partner website/ }).first()).toHaveAttribute("href", "https://trustedproject.eu/");
    await expect(page.getByRole("link", { name: /^Europress — Since AI Hackathon 2026 partner website/ }).first()).toHaveAttribute("href", "https://europressgroup.com/");
    await expect(page.getByRole("link", { name: /FORCIT Group .*\(NDA required\)/ }).first()).toBeVisible();
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const event = ld.map((t) => JSON.parse(t)).find((d) => d["@type"] === "Event");
    expect(event.sponsor.map((s: { name: string }) => s.name)).toHaveLength(15);
    expect(event.sponsor).toContainEqual({ "@type": "Organization", name: "TrustED", url: "https://trustedproject.eu/" });
    expect(event.location.map((l: { name: string }) => l.name)).toEqual(["EduCity", "BioCity", "Joki"]);
  });
});
