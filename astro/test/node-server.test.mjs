// node --test test/  — after `npm run build:node` (server/node.mjs reads dist/server/http-contract.json).
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileHeaders, headersFor, resolveFile } from "../server/node.mjs";

test("serves prerendered pages by their extensionless URL", () => {
  assert.match(resolveFile("/privacy") ?? "", /dist\/client\/privacy\.html$/);
  assert.match(resolveFile("/favicon.ico") ?? "", /favicon\.ico$/);
  assert.equal(resolveFile("/no-such-page"), undefined);
});

test("never serves files outside dist/client or host configuration files", () => {
  for (const p of ["/../package.json", "/..%2fpackage.json", "/%2e%2e/%2e%2e/package.json", "/a/../../server/node.mjs", "/_headers", "/_redirects", "/wrangler.json", "/privacy%00.html", "/%E0%A4%A"]) {
    assert.equal(resolveFile(p), undefined, p);
  }
});

test("applies the same headers as the Next.js site, noindex on the Field Guide only", () => {
  const page = headersFor("/privacy");
  assert.equal(page["X-Frame-Options"], "DENY");
  assert.equal(page["Strict-Transport-Security"], "max-age=63072000; includeSubDomains; preload");
  assert.equal(page["Cache-Control"], "public, max-age=0, must-revalidate");
  assert.equal(page["X-Robots-Tag"], undefined);
  assert.equal(headersFor("/hackathon-2026/guide")["X-Robots-Tag"], "noindex, nofollow, noimageindex");
  assert.equal(headersFor("/hackathon-2026/guide/venue")["X-Robots-Tag"], "noindex, nofollow, noimageindex");
  assert.equal(headersFor("/assets/guide/map.png")["X-Robots-Tag"], "noindex, nofollow, noimageindex");
  assert.equal(headersFor("/hackathon-2026-other")["X-Robots-Tag"], undefined);
  assert.equal(headersFor("/_astro/app.css")["Cache-Control"], "public, max-age=31536000, immutable");
});

test("the blog feed keeps the type the live site sends (PATH_HEADERS), matched on the file served", () => {
  const feed = resolveFile("/blog/feed.xml");
  assert.ok(feed, "the feed is built");
  assert.deepEqual(fileHeaders(feed, 200), { "Content-Type": "application/rss+xml; charset=utf-8" });
  // Other spellings that resolve to the same file get the same type; an error page never does.
  for (const spelling of ["/blog/feed.xml/", "/blog/feed%2Exml"]) {
    const f = resolveFile(spelling);
    if (f) assert.deepEqual(fileHeaders(f, 200), { "Content-Type": "application/rss+xml; charset=utf-8" });
  }
  assert.deepEqual(fileHeaders(feed, 404), {});
  assert.deepEqual(fileHeaders(resolveFile("/blog"), 200), {});
  // The site-wide headers are unchanged.
  assert.equal(headersFor("/blog/feed.xml")["X-Frame-Options"], "DENY");
  assert.equal(headersFor("/blog/feed.xml")["Cache-Control"], "public, max-age=0, must-revalidate");
});

test("languages (#149): a translation is served under its prefix, and only where it exists", () => {
  assert.match(resolveFile("/de/faq") ?? "", /dist\/client\/de\/faq\.html$/);
  assert.match(resolveFile("/sv/faq") ?? "", /dist\/client\/sv\/faq\.html$/);
  // No placeholder pages: no German /about and no language homes yet; English is never prefixed.
  for (const p of ["/de/about", "/de", "/en/faq", "/en"]) assert.equal(resolveFile(p), undefined, p);
  assert.equal(headersFor("/de/faq")["X-Robots-Tag"], undefined);
  assert.equal(headersFor("/de/faq")["X-Frame-Options"], "DENY");
});
