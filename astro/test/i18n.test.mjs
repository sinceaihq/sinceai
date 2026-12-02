// Languages (#149): canonical, hreflang, noindex-while-draft, sitemap and selector rules
// (src/lib/i18n-core.ts), checked against the real contract and registry and against made-up
// registries where a translation has been reviewed. No build needed.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { createI18n, normalizePath, renderSitemap, validateRegistry } from "../src/lib/i18n-core.ts";

const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const contract = read("../../locale/contract.json");
const registry = read("../src/i18n/registry.json");
const ui = read("../src/i18n/ui.json");
const shell = read("../src/i18n/shell.json");
const LOCALES = contract.locales.map((l) => l.code);
const SITE = "https://sinceai.ai";
const real = createI18n({ site: SITE, defaultLocale: contract.defaultLocale, locales: LOCALES, registry });

/** /faq reviewed in German and Finnish, draft in French; /about only a draft in Swedish. */
const reviewed = createI18n({
  site: SITE,
  defaultLocale: "en",
  locales: LOCALES,
  registry: {
    pages: {
      "/faq": {
        fi: { status: "reviewed", reviewedBy: "A. Native" },
        fr: { status: "draft", reviewedBy: null },
        de: { status: "reviewed", reviewedBy: "B. Native" },
      },
      "/about": { sv: { status: "draft", reviewedBy: null } },
      "/": { de: { status: "reviewed", reviewedBy: "B. Native" } },
    },
  },
});

test("the nine languages come from locale/contract.json, English first", () => {
  assert.deepEqual(LOCALES, ["en", "de", "fr", "nl", "pl", "it", "es", "fi", "sv"]);
  assert.equal(contract.defaultLocale, "en");
});

test("English keeps its URLs; other languages are prefixed", () => {
  assert.equal(real.localizedPath("/faq", "en"), "/faq");
  assert.equal(real.localizedPath("/faq", "de"), "/de/faq");
  assert.equal(real.localizedPath("/", "en"), "/");
  assert.equal(real.localizedPath("/", "fi"), "/fi");
  assert.deepEqual(real.splitPath("/de/faq"), { locale: "de", path: "/faq" });
  assert.deepEqual(real.splitPath("/de/faq.html"), { locale: "de", path: "/faq" });
  assert.deepEqual(real.splitPath("/fi"), { locale: "fi", path: "/" });
  assert.deepEqual(real.splitPath("/faq"), { locale: "en", path: "/faq" });
  assert.deepEqual(real.splitPath("/index.html"), { locale: "en", path: "/" });
  assert.deepEqual(real.splitPath("/blog/how-to-win-an-ai-hackathon"), { locale: "en", path: "/blog/how-to-win-an-ai-hackathon" });
  // Not a locale: an English path that merely starts with two letters.
  assert.deepEqual(real.splitPath("/events"), { locale: "en", path: "/events" });
  assert.equal(normalizePath("/partners.html"), "/partners");
});

test("the real registry is valid, and every translation has its text and vice versa", () => {
  assert.deepEqual(validateRegistry(registry, LOCALES, "en"), []);
  for (const [path, translations] of Object.entries(registry.pages)) {
    const dir = new URL(`../src/i18n/content${path === "/" ? "/home" : path}/`, import.meta.url);
    for (const code of Object.keys(translations)) assert.ok(existsSync(new URL(`${code}.json`, dir)), `${path} ${code}: content file`);
    for (const file of readdirSync(dir)) assert.ok(translations[file.replace(/\.json$/, "")], `${path}: ${file} is not in the registry`);
  }
});

test("the first page: /faq exists in all nine languages, every translation a draft", () => {
  assert.deepEqual(real.translatedLocales("/faq"), ["de", "fr", "nl", "pl", "it", "es", "fi", "sv"]);
  for (const v of real.versions("/faq").slice(1)) {
    assert.equal(v.status, "draft");
    assert.equal(v.published, false);
  }
  // Translations keep the English page's shape (lib/faqs.ts has 15 questions).
  const en = readFileSync(new URL("../../lib/faqs.ts", import.meta.url), "utf8").match(/^\s+question:/gm).length;
  const keys = (o) => JSON.stringify(Object.keys(o)) + JSON.stringify(Object.keys(o.meta)) + JSON.stringify(Object.keys(o.contact)) + JSON.stringify(Object.keys(o.crossLinks));
  const de = read("../src/i18n/content/faq/de.json");
  for (const code of real.translatedLocales("/faq")) {
    const c = read(`../src/i18n/content/faq/${code}.json`);
    assert.equal(c.faqs.length, en, `${code}: ${c.faqs.length} questions`);
    assert.equal(keys(c), keys(de), `${code}: same fields as de`);
    for (const f of c.faqs) assert.ok(f.question.trim() && f.answer.trim(), code);
  }
  // A page outside the registry has no translations.
  assert.equal(real.versions("/about").length, 1);
  assert.equal(real.version("/", "de"), undefined);
});

test("canonical is self-referencing in every language", () => {
  assert.equal(real.canonical("/faq", "en"), "https://sinceai.ai/faq");
  assert.equal(real.canonical("/faq", "de"), "https://sinceai.ai/de/faq");
  assert.equal(real.canonical("/", "en"), "https://sinceai.ai");
  for (const v of real.versions("/faq")) assert.equal(v.url, real.canonical("/faq", v.locale));
});

test("a draft is noindex and outside hreflang; English pages keep their head while nothing is reviewed", () => {
  assert.deepEqual(real.head("/faq", "de"), { robots: "noindex, follow", alternates: [] });
  // English /faq: no reviewed translation, so no hreflang (and no robots override).
  assert.deepEqual(real.head("/faq", "en"), { alternates: [] });
  assert.deepEqual(real.head("/privacy", "en"), { alternates: [] });
  assert.deepEqual(reviewed.head("/faq", "fr"), { robots: "noindex, follow", alternates: [] });
  assert.deepEqual(reviewed.head("/about", "en"), { alternates: [] });
});

test("hreflang lists only published versions, in contract order, plus x-default -> English", () => {
  const expected = [
    { hreflang: "en", href: "https://sinceai.ai/faq" },
    { hreflang: "de", href: "https://sinceai.ai/de/faq" },
    { hreflang: "fi", href: "https://sinceai.ai/fi/faq" },
    { hreflang: "x-default", href: "https://sinceai.ai/faq" },
  ];
  assert.deepEqual(reviewed.hreflang("/faq"), expected);
  // Every published version carries the same cluster; the French draft is in none of it.
  assert.deepEqual(reviewed.head("/faq", "en").alternates, expected);
  assert.deepEqual(reviewed.head("/faq", "de").alternates, expected);
  assert.equal(reviewed.head("/faq", "de").robots, undefined);
  assert.ok(!JSON.stringify(expected).includes("/fr/"));
  assert.deepEqual(reviewed.hreflang("/"), [
    { hreflang: "en", href: "https://sinceai.ai" },
    { hreflang: "de", href: "https://sinceai.ai/de" },
    { hreflang: "x-default", href: "https://sinceai.ai" },
  ]);
});

test("the sitemap lists only indexable versions, with their alternates", () => {
  const english = [
    { url: "https://sinceai.ai", lastModified: "2026-12-01T00:00:00.000Z", changeFrequency: "weekly", priority: 1 },
    { url: "https://sinceai.ai/faq", lastModified: "2026-12-01T00:00:00.000Z", changeFrequency: "monthly", priority: 0.7 },
    { url: "https://sinceai.ai/about", lastModified: "2026-12-01T00:00:00.000Z", changeFrequency: "monthly", priority: 0.8 },
  ];
  // Real registry (drafts only): unchanged, and the XML is exactly what it was without alternates.
  assert.deepEqual(real.sitemap(english), english);
  const plain = renderSitemap(real.sitemap(english));
  assert.ok(!plain.includes("xhtml"));
  assert.ok(!plain.includes("/de/"));
  assert.equal(plain, renderSitemap(english));

  const out = reviewed.sitemap(english);
  assert.deepEqual(
    out.map((e) => e.url),
    ["https://sinceai.ai", "https://sinceai.ai/de", "https://sinceai.ai/faq", "https://sinceai.ai/de/faq", "https://sinceai.ai/fi/faq", "https://sinceai.ai/about"],
  );
  assert.equal(out.find((e) => e.url === "https://sinceai.ai/about").alternates, undefined);
  assert.deepEqual(out.find((e) => e.url === "https://sinceai.ai/fi/faq").alternates, reviewed.hreflang("/faq"));
  assert.equal(out.find((e) => e.url === "https://sinceai.ai/fi/faq").priority, 0.7);
  const xml = renderSitemap(out);
  assert.match(xml, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9" xmlns:xhtml="http:\/\/www.w3.org\/1999\/xhtml">/);
  assert.match(xml, /<loc>https:\/\/sinceai.ai\/de\/faq<\/loc>\n<xhtml:link rel="alternate" hreflang="en" href="https:\/\/sinceai.ai\/faq"\/>/);
  assert.ok(xml.includes('<xhtml:link rel="alternate" hreflang="x-default" href="https://sinceai.ai/faq"/>'));
  assert.ok(!xml.includes("/fr/faq"), "a draft is never in the sitemap");
});

test("the selector: this page in that language, else that language's home, else this page, with a note", () => {
  const onFaq = real.selectorOptions("/faq", "en");
  assert.deepEqual(onFaq.map((o) => o.locale), LOCALES);
  assert.ok(onFaq.every((o) => o.translated));
  assert.equal(onFaq.find((o) => o.locale === "de").href, "/de/faq");
  assert.deepEqual(onFaq.filter((o) => o.current).map((o) => o.locale), ["en"]);
  assert.equal(real.selectorOptions("/faq", "fi").find((o) => o.locale === "en").href, "/faq");

  // No German /about and no German home yet: stay here, say it is not translated.
  assert.deepEqual(real.selectorOptions("/about", "en").find((o) => o.locale === "de"), { locale: "de", href: "/about", translated: false, current: false });
  // With a German home: go there, still with the note.
  assert.deepEqual(reviewed.selectorOptions("/about", "en").find((o) => o.locale === "de"), { locale: "de", href: "/de", translated: false, current: false });
  // A draft counts as existing (it is served, just not indexed).
  assert.deepEqual(reviewed.selectorOptions("/about", "en").find((o) => o.locale === "sv"), { locale: "sv", href: "/sv/about", translated: true, current: false });
});

test("registry validation refuses what the rules forbid", () => {
  const errors = (pages) => validateRegistry({ pages }, LOCALES, "en");
  assert.equal(errors({ "/faq": { de: { status: "reviewed", reviewedBy: null } } }).length, 1);
  assert.equal(errors({ "/faq": { de: { status: "reviewed", reviewedBy: " " } } }).length, 1);
  assert.equal(errors({ "/faq": { de: { status: "draft", reviewedBy: "Someone" } } }).length, 1);
  assert.equal(errors({ "/faq": { de: { status: "published", reviewedBy: null } } }).length, 1);
  assert.equal(errors({ "/faq": { ru: { status: "draft", reviewedBy: null } } }).length, 1);
  assert.equal(errors({ "/faq": { en: { status: "draft", reviewedBy: null } } }).length, 1);
  assert.equal(errors({ "/de/faq": { fr: { status: "draft", reviewedBy: null } } }).length, 1);
  assert.equal(errors({ "faq/": { fr: { status: "draft", reviewedBy: null } } }).length, 1);
  assert.throws(() => createI18n({ site: SITE, defaultLocale: "en", locales: LOCALES, registry: { pages: { "/faq": { xx: { status: "draft", reviewedBy: null } } } } }));
});

test("the selector's and offer's words exist in every language", () => {
  const keys = Object.keys(ui.en).sort();
  for (const code of LOCALES) {
    assert.deepEqual(Object.keys(ui[code]).sort(), keys, code);
    for (const k of keys) if (!(code === "en" && k.startsWith("draft"))) assert.ok(ui[code][k].trim(), `${code}.${k}`);
    assert.ok(ui[code].button.includes("{language}"), code);
  }
  assert.equal(ui.de.offer, "Diese Seite gibt es auch auf Deutsch.");
});

test("every shell string (header, menu, footer, cookie banner, wrap-up card) exists in all nine languages, placeholders matching", () => {
  const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
  const groups = Object.keys(shell.en);
  assert.deepEqual(groups, ["header", "footer", "cookies", "popup"]);
  assert.deepEqual(Object.keys(shell).filter((k) => !k.startsWith("$")), LOCALES);
  for (const code of LOCALES) {
    assert.deepEqual(Object.keys(shell[code]), groups, code);
    for (const g of groups) {
      assert.deepEqual(Object.keys(shell[code][g]), Object.keys(shell.en[g]), `${code}.${g}: same keys as English`);
      for (const [k, en] of Object.entries(shell.en[g])) {
        const text = shell[code][g][k];
        assert.equal(typeof text, "string", `${code}.${g}.${k}`);
        assert.ok(text.trim(), `${code}.${g}.${k} is empty`);
        assert.deepEqual(placeholders(text), placeholders(en), `${code}.${g}.${k}: placeholders`);
        // Screen-reader suffixes follow the visible text: they start with a space, like the English.
        assert.equal(text.startsWith(" "), en.startsWith(" "), `${code}.${g}.${k}: leading space`);
      }
    }
    // The registered facts stay as registered: the legal name and Business ID come from lib/org.ts.
    assert.ok(!JSON.stringify(shell[code]).includes("Since AI ry"), code);
    assert.ok(!JSON.stringify(shell[code]).includes("3593920-2"), code);
    assert.ok(shell[code].footer.address.startsWith("Haukilahdenkatu 1 A 89, 02200 Espoo, "), code);
  }
  // The national label for the Business ID, as on the platform (frontend/messages/<code>.json).
  assert.equal(shell.fi.footer.businessId, "Y-tunnus {id}");
  assert.equal(shell.sv.footer.businessId, "FO-nummer {id}");
  assert.equal(shell.de.footer.businessId, "Organisationskennung {id}");
});

test("shell links: the page in this language when the registry has it, else the English URL marked hreflang=en", () => {
  assert.deepEqual(real.shellLink("/faq", "en"), { href: "/faq" });
  assert.deepEqual(real.shellLink("/about", "en"), { href: "/about" });
  assert.deepEqual(real.shellLink("/faq", "de"), { href: "/de/faq" });
  assert.deepEqual(real.shellLink("/about", "de"), { href: "/about", hreflang: "en" });
  // No language homes yet: the logo goes to the English home.
  assert.deepEqual(real.shellLink("/", "fi"), { href: "/", hreflang: "en" });
  assert.deepEqual(real.shellLink("/hackathon#recap", "sv"), { href: "/hackathon#recap", hreflang: "en" });
  assert.deepEqual(reviewed.shellLink("/", "de"), { href: "/de" });
  assert.deepEqual(reviewed.shellLink("/faq#contact", "fi"), { href: "/fi/faq#contact" });
  assert.deepEqual(reviewed.shellLink("/about", "sv"), { href: "/sv/about" });
});
