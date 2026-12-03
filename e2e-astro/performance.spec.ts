import { expect, test, type Page, type Request } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { PAGES } from "./pages";

/**
 * Performance budget for the Astro site (#148): what a first visit downloads before the load event,
 * layout stability, and that nothing leaves the site before the visitor engages. Byte and request budgets are
 * deterministic and asserted; lab timings (LCP, long tasks) are recorded in the report, not asserted —
 * a local server says little about field speed, which is CrUX/Search Console's job.
 *
 * Each test writes one JSON record to perf-results/; `node scripts/astro-perf-report.mjs` turns them
 * into a dated table with the commit.
 */
type Budget = {
  scriptGzipBytes: number;
  stylesheetGzipBytes: number;
  eagerImageBytes: { desktop: number; mobile: number };
  fontFiles: number;
  requests: number;
  cls: number;
};
const BUDGETS = JSON.parse(readFileSync(path.join(__dirname, "budgets.json"), "utf8")) as {
  default: Budget;
  routes: Record<string, Partial<Budget>>;
};
const budgetFor = (route: string): Budget => ({ ...BUDGETS.default, ...BUDGETS.routes[route] });
const OUT = path.join(__dirname, "../perf-results");
/**
 * Loaded by BaseLayout's deferred loader on the first interaction (headless browsers can emit a
 * synthetic pointer event at load, so timing alone cannot tell). Never charged to the page budget;
 * recorded as afterEngagement. That the loader is the only way in is asserted from the HTML below.
 */
const ENGAGEMENT_HOSTS = new Set(["www.googletagmanager.com", "www.google-analytics.com", "region1.google-analytics.com"]);

interface Loaded {
  url: string;
  type: string;
  bytes: number;
  gzipBytes: number;
}

async function firstVisit(page: Page, route: string) {
  const loaded: Loaded[] = [];
  const pending: Promise<void>[] = [];
  // Collection ends once the visit is measured. A request that finishes later (a lazy image the
  // scroll-through started) is not part of it, and reading it would race the page closing at the
  // end of the test: "request.response: Target page, context or browser has been closed", an
  // unhandled rejection that failed WebKit and iPhone runs at random.
  let collecting = true;
  page.on("requestfinished", (req: Request) => {
    if (!collecting) return;
    pending.push(
      (async () => {
        const res = await req.response().catch(() => null);
        if (!res) return;
        const body = await res.body().catch(() => Buffer.alloc(0));
        const compressible = ["document", "script", "stylesheet", "fetch", "xhr"].includes(req.resourceType());
        loaded.push({
          url: req.url(),
          type: req.resourceType(),
          bytes: body.length,
          // What a compressing edge sends; images and fonts are already compressed.
          gzipBytes: compressible ? gzipSync(body, { level: 6 }).length : body.length,
        });
      })(),
    );
  });
  // Layout shifts and LCP, from the start of the page's life.
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number; __lcp: number; __longTasks: number };
    w.__cls = 0;
    w.__lcp = 0;
    w.__longTasks = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!e.hadRecentInput) w.__cls += e.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      const last = list.getEntries().at(-1);
      if (last) w.__lcp = last.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) w.__longTasks += Math.max(0, e.duration - 50);
      }).observe({ type: "longtask", buffered: true });
    } catch {
      /* not every engine reports long tasks */
    }
  });
  const res = await page.goto(route, { waitUntil: "load" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => setTimeout(r, 500));
  });
  // The budget is what a visitor gets before they touch anything. The first scroll, tap or key is
  // engagement: then (as on the Next.js site) gtag.js loads in idle time under Consent Mode defaults
  // of "denied". That is recorded separately as afterEngagement, not charged to the page.
  await Promise.all(pending);
  const deferred = (l: Loaded) => ENGAGEMENT_HOSTS.has(new URL(l.url).host);
  const beforeEngagement = loaded.filter((l) => !deferred(l));
  // Scroll through once so late shifts (lazy images without dimensions) are counted too.
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) {
      scrollTo(0, y);
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    }
    scrollTo(0, 0);
  });
  await Promise.all(pending);
  collecting = false;
  const vitals = await page.evaluate(() => {
    const w = window as unknown as { __cls: number; __lcp: number; __longTasks: number };
    return { cls: w.__cls, lcpMs: Math.round(w.__lcp), blockingMs: Math.round(w.__longTasks) };
  });
  const html = (await res?.text()) ?? "";
  return { status: res?.status(), html, loaded: beforeEngagement, afterEngagement: loaded.filter((l) => !beforeEngagement.includes(l)), vitals };
}

for (const route of PAGES) {
  test(`${route} stays within its budget`, async ({ page, baseURL }, info) => {
    const kind = info.project.name === "mobile" ? "mobile" : "desktop";
    test.skip(info.project.name === "tablet", "desktop and mobile bound the budget");
    const budget = budgetFor(route);
    const { status, html, loaded, afterEngagement, vitals } = await firstVisit(page, route);
    expect(status).toBe(200);

    const origin = new URL(baseURL!).origin;
    const sum = (type: string, key: "bytes" | "gzipBytes") =>
      loaded.filter((l) => l.type === type).reduce((n, l) => n + l[key], 0);
    const record = {
      route,
      project: info.project.name,
      requests: loaded.length,
      documentGzipBytes: sum("document", "gzipBytes"),
      scriptGzipBytes: sum("script", "gzipBytes"),
      stylesheetGzipBytes: sum("stylesheet", "gzipBytes"),
      imageBytes: sum("image", "bytes"),
      fontFiles: loaded.filter((l) => l.type === "font").length,
      fontBytes: sum("font", "bytes"),
      media: loaded.filter((l) => l.type === "media").length,
      thirdParty: loaded.filter((l) => !l.url.startsWith(origin)).map((l) => new URL(l.url).host),
      ...vitals,
      // For the record only (see above): what the first interaction adds.
      afterEngagement: afterEngagement.map((l) => ({ host: new URL(l.url).host, type: l.type, gzipBytes: l.gzipBytes })),
    };
    mkdirSync(OUT, { recursive: true });
    writeFileSync(path.join(OUT, `${info.project.name}${route.replace(/\//g, "_") || "_"}.json`), JSON.stringify(record, null, 2));
    await info.attach("performance", { body: JSON.stringify(record, null, 2), contentType: "application/json" });

    expect.soft(record.scriptGzipBytes, "JavaScript before load (gzip)").toBeLessThanOrEqual(budget.scriptGzipBytes);
    expect.soft(record.stylesheetGzipBytes, "CSS before load (gzip)").toBeLessThanOrEqual(budget.stylesheetGzipBytes);
    expect.soft(record.imageBytes, "images fetched before load").toBeLessThanOrEqual(budget.eagerImageBytes[kind]);
    expect.soft(record.fontFiles, "font files before load").toBeLessThanOrEqual(budget.fontFiles);
    expect.soft(record.requests, "requests before load").toBeLessThanOrEqual(budget.requests);
    expect.soft(record.cls, "cumulative layout shift").toBeLessThanOrEqual(budget.cls);
    // Video and other media wait for the visitor; nothing goes to another site before consent.
    expect.soft(record.media, "media fetched eagerly").toBe(0);
    expect(record.thirdParty, "requests to other sites before the visitor engages").toEqual([]);
    // No script, stylesheet, preload or image in the HTML points at another site: everything external
    // goes through the engagement loader.
    const eagerTags = [...html.matchAll(/<(script|link|img|iframe|video|source)\b[^>]*>/gi)]
      .map((m) => m[0])
      .filter((tag) => /\b(?:src|href)="https?:\/\//.test(tag) && !tag.includes(`"${origin}`))
      .filter((tag) => !/^<link\b/i.test(tag) || /rel="(?:stylesheet|preload|modulepreload|preconnect|dns-prefetch|icon)"/.test(tag));
    expect(eagerTags, "external resources referenced in the HTML").toEqual([]);
  });
}
