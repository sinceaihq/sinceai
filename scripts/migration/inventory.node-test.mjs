// node --test scripts/migration/inventory.node-test.mjs  (also run by Jest: lib/migration-inventory.test.ts; the name keeps Jest from collecting it directly)
import assert from "node:assert/strict";
import { test } from "node:test";
import { compare, internalPaths, parseHtml } from "./inventory.mjs";

const PAGE = `<!doctype html><html lang="en"><head>
<title>Since AI &amp; friends</title>
<meta name="description" content="A  page.">
<meta name="robots" content="index, follow">
<meta property="og:title" content="OG title"><meta name="twitter:card" content="summary">
<link rel="canonical" href="https://sinceai.ai/x">
<link rel="alternate" hreflang="fi" href="https://sinceai.ai/fi/x">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization"},{"@type":["Event","Thing"]}]}</script>
<script type="application/ld+json">{not json</script>
</head><body><h1>Hello <em>world</em></h1><section id="registration"></section><div id=":r1:"></div><div id="_R_abc"></div>
<a href="/about#team">About</a><a href="https://sinceai.ai/faq?x=1">FAQ</a><a href="https://elsewhere.org/">x</a>
<a href="mailto:a@b.c">mail</a><a href="/assets/logo.png">logo</a><a href="#top">top</a></body></html>`;

test("parseHtml extracts the SEO contract of a page", () => {
  const p = parseHtml(PAGE);
  assert.equal(p.title, "Since AI & friends");
  assert.equal(p.description, "A page.");
  assert.equal(p.robots, "index, follow");
  assert.equal(p.canonical, "https://sinceai.ai/x");
  assert.deepEqual(p.og, { "og:title": "OG title", "twitter:card": "summary" });
  assert.deepEqual(p.jsonLd, ["(invalid JSON-LD)", "Event", "Organization", "Thing"]);
  assert.deepEqual(p.h1, ["Hello world"]);
  assert.deepEqual(p.ids, ["registration"], "framework-generated ids are not anchors");
  assert.deepEqual(p.hreflang, ["fi https://sinceai.ai/fi/x"]);
  assert.equal(p.lang, "en");
});

test("internalPaths keeps same-origin page paths only", () => {
  const { hrefs } = parseHtml(PAGE);
  assert.deepEqual(internalPaths(hrefs, "https://sinceai.ai/x", "https://sinceai.ai").sort(), ["/about", "/faq"]);
});

const page = (over = {}) => ({ path: "/a", status: 200, title: "T", canonical: "c", robots: "index", h1: ["H"], jsonLd: ["Event"], ids: ["one", "two"], headers: { "x-frame-options": "DENY", "cache-control": "x" }, ...over });

test("compare passes identical inventories and reports new URLs without failing", () => {
  const { problems, added } = compare({ pages: [page()] }, { pages: [page(), page({ path: "/new" })] });
  assert.deepEqual(problems, []);
  assert.deepEqual(added, ["/new"]);
});

test("compare fails on a missing URL, a changed status, title, robots, header or a lost anchor", () => {
  const { problems } = compare(
    { pages: [page(), page({ path: "/gone" })] },
    { pages: [page({ status: 404, title: "U", robots: "noindex", ids: ["one"], headers: { "x-frame-options": "SAMEORIGIN", "cache-control": "other" } })] },
  );
  const fields = problems.map((p) => `${p.path} ${p.field}`).sort();
  assert.deepEqual(fields, ["/a header:x-frame-options", "/a ids", "/a robots", "/a status", "/a title", "/gone missing"]);
  assert.deepEqual(problems.find((p) => p.field === "ids").was, ["two"]);
});

test("compare accepts documented exceptions, exact or by prefix", () => {
  const { problems } = compare(
    { pages: [page(), page({ path: "/guide/x" })] },
    { pages: [page({ title: "U" }), page({ path: "/guide/x", h1: [] })] },
    [{ path: "/a", field: "title", reason: "r" }, { path: "/guide/*", field: "*", reason: "r" }],
  );
  assert.deepEqual(problems, []);
});

test("compare --only limits the check to the migrated routes", () => {
  const { problems } = compare({ pages: [page(), page({ path: "/later" })] }, { pages: [page()] }, [], ["/a"]);
  assert.deepEqual(problems, []);
});

test("compare accepts a security header the old site did not send, but not a removed one", () => {
  const { problems } = compare(
    { pages: [page({ headers: { "x-frame-options": "DENY" } })] },
    { pages: [page({ headers: { "strict-transport-security": "max-age=1" } })] },
  );
  assert.deepEqual(problems.map((p) => p.field), ["header:x-frame-options"]);
});
