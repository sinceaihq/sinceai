// node --test test/  — after `npm run build:node` (server/node.mjs reads dist/server/http-contract.json).
import assert from "node:assert/strict";
import { test } from "node:test";
import { headersFor, resolveFile } from "../server/node.mjs";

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

test("the blog feed keeps the type the live site sends (PATH_HEADERS)", () => {
  const feed = headersFor("/blog/feed.xml");
  assert.equal(feed["Content-Type"], "application/rss+xml; charset=utf-8");
  assert.equal(feed["Cache-Control"], "public, max-age=0, must-revalidate");
  assert.equal(feed["X-Frame-Options"], "DENY");
  assert.equal(headersFor("/blog")["Content-Type"], undefined);
});
