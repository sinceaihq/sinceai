// Languages (#149), the translated pages after /faq: /events and /partners. Every piece of data a
// translated page shows has its words in every language (a new event, partner tier, challenge summary or
// step fails here until it is translated), the translations keep the English page's shape, placeholders
// and figures, and dates are dates in the event time zone, formatted in the page's language. No build needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { createI18n } from "../src/lib/i18n-core.ts";
import { calendarDate, formatCount, formatDateRange, formatEur, isoDateRange, regionName, templateParts } from "../src/lib/i18n-format.ts";

// The shared data modules (lib/*.ts) import each other without a file extension, as the bundlers allow.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (error?.code === "ERR_MODULE_NOT_FOUND" && /^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier)) return next(`${specifier}.ts`, context);
      throw error;
    }
  },
});
const { EVENTS } = await import("../src/lib/events.ts");
const { PARTNERS } = await import("../../lib/partners.ts");

const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const source = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
const contract = read("../../locale/contract.json");
const registry = read("../src/i18n/registry.json");
const LOCALES = contract.locales.map((l) => l.code);
const TRANSLATED = LOCALES.filter((l) => l !== "en");
const ZONE = contract.eventTimeZone;
const real = createI18n({ site: "https://sinceai.ai", defaultLocale: "en", locales: LOCALES, registry });
const content = (page, code) => read(`../src/i18n/content/${page}/${code}.json`);

/** Every string in a content file, by its path ("events.hackathon-2026.summary"). */
function leaves(value, path = "", out = {}) {
  if (typeof value === "string") out[path] = value;
  else if (Array.isArray(value)) value.forEach((v, i) => leaves(v, `${path}[${i}]`, out));
  else for (const [k, v] of Object.entries(value)) leaves(v, path ? `${path}.${k}` : k, out);
  return out;
}
const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
/** The figures in a text, notation aside: "10.000+", "10 000+" and "10,000+" are all 10000. */
const figures = (text) => (text.replace(/\{\w+\}/g, "").match(/\d+(?:[.,\s  ]\d{3})*/g) ?? []).map((n) => n.replace(/\D/g, "")).sort();

test("/events and /partners exist in all eight other languages, every one a draft (noindex, no hreflang, not in the sitemap)", () => {
  for (const page of ["/events", "/partners"]) {
    assert.deepEqual(real.translatedLocales(page), TRANSLATED, page);
    for (const code of TRANSLATED) {
      assert.equal(real.version(page, code).status, "draft", `${page} ${code}`);
      assert.deepEqual(real.head(page, code), { robots: "noindex, follow", alternates: [] }, `${page} ${code}`);
    }
    // The English page keeps its head and its single sitemap entry while every translation is a draft.
    assert.deepEqual(real.head(page, "en"), { alternates: [] });
    const entry = [{ url: `https://sinceai.ai${page}`, lastModified: "2026-12-01T00:00:00.000Z", changeFrequency: "monthly", priority: 0.8 }];
    assert.deepEqual(real.sitemap(entry), entry);
  }
});

test("the shell links /events and /partners in the page's language once they exist", () => {
  for (const code of TRANSLATED) {
    assert.deepEqual(real.shellLink("/events", code), { href: `/${code}/events` });
    assert.deepEqual(real.shellLink("/partners", code), { href: `/${code}/partners` });
  }
  assert.deepEqual(real.shellLink("/events", "en"), { href: "/events" });
  // Still English where there is no translation.
  assert.deepEqual(real.shellLink("/projects", "de"), { href: "/projects", hreflang: "en" });
});

for (const page of ["events", "partners"]) {
  test(`${page}: every language has the same strings as German, with the same placeholders and figures`, () => {
    const de = leaves(content(page, "de"));
    for (const code of TRANSLATED) {
      const c = leaves(content(page, code));
      assert.deepEqual(Object.keys(c), Object.keys(de), `${code}: same fields, in the same order`);
      for (const [key, text] of Object.entries(c)) {
        assert.ok(text.trim(), `${code} ${key} is empty`);
        assert.deepEqual(placeholders(text), placeholders(de[key]), `${code} ${key}: placeholders`);
        assert.deepEqual(figures(text), figures(de[key]), `${code} ${key}: figures`);
        assert.equal(text.startsWith(" "), de[key].startsWith(" "), `${code} ${key}: a screen-reader suffix starts with a space`);
      }
    }
  });
}

test("events: every event in src/lib/events.ts is translated in every language, and they are the events the English page shows", () => {
  const ids = EVENTS.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, "ids are unique");
  for (const code of TRANSLATED) assert.deepEqual(Object.keys(content("events", code).events), ids, `${code}: one entry per event id, no other`);
  // The English page's event headings: a new event there fails here until it is listed and translated.
  const english = [...source("../src/pages/events.astro").matchAll(/<h[23][^>]*>\s*(Since AI Hackathon \d{4})\s*<\/h[23]>/g)].map((m) => m[1]);
  assert.deepEqual(EVENTS.map((e) => e.name), english);
});

test("events: names, places and dates come from the shared data in lib/sinceai.ts, unchanged", () => {
  const sinceai = source("../../lib/sinceai.ts");
  const e2026 = EVENTS.find((e) => e.id === "hackathon-2026");
  const e2025 = EVENTS.find((e) => e.id === "hackathon-2025");
  assert.ok(sinceai.includes(`startDate: "${e2026.start}"`) && sinceai.includes(`endDate: "${e2026.end}"`));
  assert.ok(sinceai.includes(`startDate: "${e2025.start}"`) && sinceai.includes(`endDate: "${e2025.end}"`));
  // The dates the English page writes out: "November 6-8, 2026" and COPY.eventDateRange "November 21–23, 2025".
  assert.equal(isoDateRange(e2026.start, e2026.end, ZONE), "2026-11-06/2026-11-08");
  assert.equal(isoDateRange(e2025.start, e2025.end, ZONE), "2025-11-21/2025-11-23");
  assert.match(source("../src/pages/events.astro"), /November 6-8, 2026/);
  assert.ok(sinceai.includes('eventDateRange: "November 21–23, 2025"'));
  // No translation renames an event, a venue or a partner.
  for (const code of TRANSLATED) {
    const text = JSON.stringify(content("events", code));
    for (const name of ["Since AI Hackathon 2026", "EduCity", "Turku"]) assert.ok(text.includes(name), `${code}: ${name}`);
  }
});

test("partners: every partner tier in lib/partners.ts has its title in every language; names stay as they are", () => {
  const tiers = [...new Set(PARTNERS.map((p) => String(p.tier)))].sort();
  assert.ok(PARTNERS.length > 0);
  for (const code of TRANSLATED) {
    const s = content("partners", code).partnersSection;
    assert.deepEqual(Object.keys(s.tiers).sort(), tiers, `${code}: one title per tier in the data`);
    // A partner's name is filled in from the data, never written into a translation.
    assert.deepEqual(placeholders(s.linkLabel), ["{name}"], code);
    assert.deepEqual(placeholders(s.logoAlt), ["{name}"], code);
  }
});

test("partners: challenge summaries, steps, FAQ and related links match the English page, keyed by partner, number and path", () => {
  const english = source("../src/pages/partners.astro");
  const partners = [...english.matchAll(/^\s+partner: "([^"]+)",/gm)].map((m) => m[1]);
  const steps = [...english.matchAll(/^\s+n: "(\d+)",/gm)].map((m) => m[1]);
  const questions = english.match(/^\s+question: "/gm).length;
  const related = [...english.matchAll(/\{ href: "(\/[^"]*)",\s+label: "/g)].map((m) => m[1]);
  assert.deepEqual(partners, ["Kongsberg", "Sandvik", "Valmet", "ElevenLabs"]);
  assert.equal(steps.length, 4);
  for (const code of TRANSLATED) {
    const c = content("partners", code);
    assert.deepEqual(Object.keys(c.challenges.items), partners, `${code}: challenge summaries`);
    assert.deepEqual(Object.keys(c.steps.items), steps, `${code}: steps`);
    assert.equal(c.faq.items.length, questions, `${code}: FAQ`);
    assert.deepEqual(Object.keys(c.related.links), related, `${code}: related links`);
    for (const item of Object.values(c.challenges.items)) assert.equal(item.tags.length, 4, code);
    // The pilot's programme link has a place in the text.
    assert.ok(c.ways.pilot.points.some((p) => p.includes("{programme}")), code);
  }
});

test("dates are calendar dates in Europe/Helsinki, formatted in the page's language and never shifted", () => {
  assert.equal(ZONE, "Europe/Helsinki");
  // 00:30 in Helsinki is still the day before in UTC: the date is Helsinki's.
  assert.equal(calendarDate("2026-11-06T00:30:00+02:00", ZONE), "2026-11-06");
  assert.equal(calendarDate("2027-10-15", ZONE), "2027-10-15");
  const expected = {
    de: "15.–17. Oktober 2027",
    fr: "15–17 octobre 2027",
    nl: "15–17 oktober 2027",
    pl: "15–17 października 2027",
    it: "15–17 ottobre 2027",
    es: "15–17 de octubre de 2027",
    fi: "15.–17. lokakuuta 2027",
    sv: "15–17 oktober 2027",
  };
  const original = process.env.TZ;
  try {
    // The same text wherever the server runs, from UTC−11 to UTC+14.
    for (const tz of ["UTC", "Pacific/Pago_Pago", "America/Los_Angeles", "Asia/Tokyo", "Pacific/Kiritimati"]) {
      process.env.TZ = tz;
      for (const [code, text] of Object.entries(expected)) assert.equal(formatDateRange("2027-10-15", "2027-10-17", code, ZONE), text, `${code} in ${tz}`);
      for (const code of TRANSLATED) assert.match(formatDateRange("2026-11-06T15:00:00+02:00", "2026-11-08T15:30:00+02:00", code, ZONE), /\b6\b.*\b8\b.*2026/, `${code} in ${tz}`);
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
  // Italian range days as numbers, not "06–08".
  assert.equal(formatDateRange("2026-11-06T15:00:00+02:00", "2026-11-08T15:30:00+02:00", "it", ZONE), "6–8 novembre 2026");
  assert.equal(formatDateRange("2027-10-15", "2027-10-15", "de", ZONE), "15. Oktober 2027");
});

test("counts and euro amounts keep their number and take the language's notation", () => {
  const nbsp = /[  ]/g;
  const amounts = Object.fromEntries(TRANSLATED.map((code) => [code, formatEur(50_000, code).replace(nbsp, " ")]));
  assert.deepEqual(amounts, { de: "50.000 €", fr: "50 000 €", nl: "€ 50.000", pl: "50 000 €", it: "50.000 €", es: "50.000 €", fi: "50 000 €", sv: "50 000 €" });
  for (const code of TRANSLATED) assert.equal(formatEur(50_000, code).replace(/\D/g, ""), "50000", code);
  assert.equal(formatEur(10_000, "de", true).replace(nbsp, " "), "10.000+ €");
  assert.equal(formatEur(10_000, "nl", true).replace(nbsp, " "), "€ 10.000+");
  assert.equal(formatCount(10_000, "de", true), "10.000+");
  assert.equal(formatCount(1_000, "pl", true), "1000+");
  assert.equal(formatCount(260, "fi", true), "260+");
  assert.equal(regionName("FI", "de"), "Finnland");
  assert.equal(regionName("FI", "fi"), "Suomi");
});

test("template parts: links go where the translation puts their placeholder", () => {
  assert.deepEqual(templateParts("Lies {guides} oder {projects}."), [
    { text: "Lies " },
    { text: "{guides}", key: "guides" },
    { text: " oder " },
    { text: "{projects}", key: "projects" },
    { text: "." },
  ]);
  for (const code of TRANSLATED) assert.deepEqual(placeholders(content("events", code).stayUpdated.newHere), ["{guides}", "{projects}"], code);
});
