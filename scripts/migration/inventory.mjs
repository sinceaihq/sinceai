#!/usr/bin/env node
/**
 * Route, SEO and header inventory of a running sinceai.ai — the parity oracle for the Astro
 * migration (#142). It records what a crawler, a browser and a link from elsewhere see on every
 * public URL, so the new implementation can be compared with the old one, field by field.
 *
 *   node scripts/migration/inventory.mjs crawl <base-url> [--out file.json] [--max 400] [--paths-from old.json]
 *       Starts from /sitemap.xml plus docs/migration/seed-routes.txt, follows same-origin links,
 *       and records per URL: status, redirect target, selected headers, title, description,
 *       canonical, robots, Open Graph/Twitter, JSON-LD @types, h1s, element ids (anchors),
 *       hreflang and outgoing internal links. --paths-from also visits every path of an earlier
 *       inventory, so a partial new site is checked on exactly the old URLs.
 *
 *   node scripts/migration/inventory.mjs compare <old.json> <new.json> [--json] [--only /a,/b]
 *       Exits 1 when a URL is missing, or its status, redirect, canonical, robots, title,
 *       description, h1, JSON-LD types, a security header or a previously existing anchor id differs.
 *       Differences that are intended go into docs/migration/parity-exceptions.json with a reason.
 *       --only limits the comparison to the listed paths (the routes migrated so far).
 *
 * Node built-ins only (fetch, Node >= 18). Hosts are compared by path: run both crawls with the
 * same content (e.g. a local build of main and a local build of the branch).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SEED_FILE = path.join(ROOT, "docs/migration/seed-routes.txt");
const EXCEPTIONS_FILE = path.join(ROOT, "docs/migration/parity-exceptions.json");

/** Headers whose value is part of the public contract (security, indexing, caching, type). */
export const HEADERS = [
  "content-type",
  "cache-control",
  "x-robots-tag",
  "content-security-policy",
  "strict-transport-security",
  "x-content-type-options",
  "x-frame-options",
  "referrer-policy",
  "permissions-policy",
  "cross-origin-opener-policy",
  "x-xss-protection",
];
/**
 * Headers that must match exactly between old and new. Recorded but not enforced: Cache-Control
 * (the host decides), Content-Type (charset spelling) and the obsolete X-XSS-Protection.
 */
const STRICT_HEADERS = HEADERS.filter((h) => !["cache-control", "content-type", "x-xss-protection"].includes(h));

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const attr = (tag, name) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return m ? decode(m[2] ?? m[3] ?? m[4] ?? "") : undefined;
};
const stripTags = (s) => decode(s.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<[^>]+>/g, " "));

/** Extract the SEO-relevant facts of one HTML document. Pure, unit-tested. */
export function parseHtml(html) {
  const head = html.slice(0, Math.max(html.search(/<\/head>/i), 0)) || html;
  const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  const meta = (key) => {
    const tag = metas.find((t) => (attr(t, "name") ?? attr(t, "property"))?.toLowerCase() === key);
    return tag ? attr(tag, "content") : undefined;
  };
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  const canonicalTag = links.find((t) => attr(t, "rel")?.toLowerCase() === "canonical");
  const hreflang = links
    .filter((t) => attr(t, "rel")?.toLowerCase() === "alternate" && attr(t, "hreflang"))
    .map((t) => `${attr(t, "hreflang")} ${attr(t, "href")}`)
    .sort();
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1];
  const jsonLdTypes = new Set();
  for (const m of html.matchAll(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (n) => {
        if (Array.isArray(n)) return n.forEach(walk);
        if (n && typeof n === "object") {
          if (n["@type"]) [].concat(n["@type"]).forEach((t) => jsonLdTypes.add(t));
          if (n["@graph"]) walk(n["@graph"]);
        }
      };
      walk(JSON.parse(m[1]));
    } catch {
      jsonLdTypes.add("(invalid JSON-LD)");
    }
  }
  const body = html.slice(Math.max(html.search(/<body/i), 0));
  const ids = [...new Set([...body.matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]))]
    // React's generated ids (:r1:, «r1», _R_…) are not anchors anyone links to.
    // React streaming boundaries (B:0, S:0) are not anchors either.
    .filter((id) => !/^(:|«|_R_|radix-|headlessui-)/.test(id) && !/^[BSP]:\d+$/.test(id))
    .sort();
  const hrefs = [...body.matchAll(/<a\b[^>]*\shref\s*=\s*("([^"]*)"|'([^']*)')/gi)].map((m) => decode(m[2] ?? m[3] ?? ""));
  return {
    title: title ? decode(title) : undefined,
    description: meta("description"),
    canonical: canonicalTag ? attr(canonicalTag, "href") : undefined,
    robots: meta("robots"),
    og: Object.fromEntries(["og:title", "og:description", "og:image", "og:url", "og:type", "twitter:card"].map((k) => [k, meta(k)]).filter(([, v]) => v)),
    jsonLd: [...jsonLdTypes].sort(),
    h1: [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => stripTags(m[1])),
    ids,
    hreflang,
    hrefs,
    lang: attr(/<html\b[^>]*>/i.exec(html)?.[0] ?? "", "lang"),
  };
}

/** Same-origin paths (without fragment or query) linked from a page. */
export function internalPaths(hrefs, pageUrl, origin) {
  const out = new Set();
  for (const h of hrefs) {
    if (!h || /^(mailto:|tel:|javascript:|#)/i.test(h)) continue;
    let u;
    try {
      u = new URL(h, pageUrl);
    } catch {
      continue;
    }
    if (u.origin !== origin) continue;
    if (/\.(png|jpe?g|webp|avif|gif|svg|ico|pdf|zip|mp4|webm|woff2?|ics|xml|txt|json)$/i.test(u.pathname)) continue;
    out.add(u.pathname);
  }
  return [...out];
}

async function fetchOne(base, p) {
  const url = new URL(p, base).toString();
  const res = await fetch(url, { redirect: "manual", headers: { "user-agent": "sinceai-migration-inventory/1", accept: "text/html,*/*" } });
  const headers = Object.fromEntries(HEADERS.map((h) => [h, res.headers.get(h) ?? undefined]).filter(([, v]) => v !== undefined));
  const entry = { path: p, status: res.status, headers };
  if (res.status >= 300 && res.status < 400) {
    const loc = res.headers.get("location");
    if (loc) {
      const target = new URL(loc, url);
      entry.redirect = target.origin === new URL(base).origin ? target.pathname + target.search + target.hash : target.toString();
    }
    return { entry, html: undefined };
  }
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("text/html")) {
    const buf = Buffer.from(await res.arrayBuffer());
    entry.bytes = buf.length;
    return { entry, html: undefined };
  }
  const html = await res.text();
  return { entry, html };
}

async function crawl(base, { max = 400, pathsFrom } = {}) {
  const origin = new URL(base).origin;
  const queue = new Set(["/"]);
  if (existsSync(SEED_FILE)) {
    for (const line of readFileSync(SEED_FILE, "utf8").split("\n")) {
      const p = line.replace(/#.*/, "").trim();
      if (p) queue.add(p);
    }
  }
  if (pathsFrom) for (const p of JSON.parse(readFileSync(pathsFrom, "utf8")).pages) queue.add(p.path);
  try {
    const sm = await (await fetch(new URL("/sitemap.xml", base))).text();
    for (const m of sm.matchAll(/<loc>([^<]+)<\/loc>/g)) queue.add(new URL(m[1].trim()).pathname);
  } catch {
    /* no sitemap: seeds and links only */
  }
  const seen = new Map();
  const todo = [...queue];
  while (todo.length && seen.size < max) {
    const batch = todo.splice(0, 6).filter((p) => !seen.has(p));
    const results = await Promise.all(
      batch.map((p) =>
        fetchOne(base, p).catch((e) => ({ entry: { path: p, status: 0, error: String(e?.message ?? e) }, html: undefined })),
      ),
    );
    for (const { entry, html } of results) {
      if (html !== undefined) {
        const parsed = parseHtml(html);
        const links = internalPaths(parsed.hrefs, new URL(entry.path, base).toString(), origin);
        delete parsed.hrefs;
        Object.assign(entry, parsed, { links: links.sort() });
        for (const l of links) if (!seen.has(l) && !todo.includes(l) && !batch.includes(l)) todo.push(l);
      }
      if (entry.redirect && entry.redirect.startsWith("/")) {
        const target = entry.redirect.replace(/[?#].*$/, "");
        if (!seen.has(target) && !todo.includes(target)) todo.push(target);
      }
      seen.set(entry.path, entry);
    }
  }
  const pages = [...seen.values()].sort((a, b) => a.path.localeCompare(b.path));
  return { base, crawledAt: new Date().toISOString(), truncated: todo.length > 0, count: pages.length, pages };
}

/** Compare two inventories by path. Pure, unit-tested. */
export function compare(oldInv, newInv, exceptions = [], only) {
  const allowed = (p, field) => exceptions.some((e) => (e.path === p || (e.path.endsWith("*") && p.startsWith(e.path.slice(0, -1)))) && (e.field === field || e.field === "*"));
  const byPath = new Map(newInv.pages.map((p) => [p.path, p]));
  const problems = [];
  const report = (p, field, was, now) => {
    if (!allowed(p, field)) problems.push({ path: p, field, was, now });
  };
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  for (const o of oldInv.pages) {
    if (only && !only.includes(o.path)) continue;
    const n = byPath.get(o.path);
    if (!n) {
      report(o.path, "missing", o.status, undefined);
      continue;
    }
    for (const f of ["status", "redirect", "canonical", "robots", "title", "description", "h1", "jsonLd", "lang", "hreflang"]) {
      if (!same(o[f], n[f])) report(o.path, f, o[f], n[f]);
    }
    for (const h of STRICT_HEADERS) {
      // A header the old site did not send (e.g. security headers on redirects) is an addition, not a regression.
      if (o.headers?.[h] === undefined) continue;
      if (!same(o.headers?.[h], n.headers?.[h])) report(o.path, `header:${h}`, o.headers?.[h], n.headers?.[h]);
    }
    const lost = (o.ids ?? []).filter((id) => !(n.ids ?? []).includes(id));
    if (lost.length) report(o.path, "ids", lost, undefined);
  }
  const added = newInv.pages.filter((p) => !oldInv.pages.some((o) => o.path === p.path) && (!only || only.includes(p.path))).map((p) => p.path);
  return { problems, added };
}

async function main() {
  const [cmd, a, b] = process.argv.slice(2);
  const flag = (name) => {
    const i = process.argv.indexOf(name);
    return i === -1 ? undefined : process.argv[i + 1];
  };
  if (cmd === "crawl" && a) {
    const inv = await crawl(a, { max: Number(flag("--max") ?? 400), pathsFrom: flag("--paths-from") });
    const out = flag("--out");
    const json = JSON.stringify(inv, null, 2) + "\n";
    if (out) writeFileSync(out, json);
    else process.stdout.write(json);
    const errors = inv.pages.filter((p) => p.status === 0 || p.status >= 500);
    console.error(`inventory: ${inv.count} URLs from ${a}${inv.truncated ? " (truncated at --max)" : ""}; ${errors.length} error(s)`);
    process.exit(errors.length ? 1 : 0);
  }
  if (cmd === "compare" && a && b) {
    const exceptions = existsSync(EXCEPTIONS_FILE) ? JSON.parse(readFileSync(EXCEPTIONS_FILE, "utf8")).exceptions : [];
    const only = flag("--only")?.split(",").map((p) => p.trim()).filter(Boolean);
    const { problems, added } = compare(JSON.parse(readFileSync(a, "utf8")), JSON.parse(readFileSync(b, "utf8")), exceptions, only);
    if (process.argv.includes("--json")) console.log(JSON.stringify({ problems, added }, null, 2));
    else {
      for (const p of problems) console.log(`${p.path}  ${p.field}\n    was: ${JSON.stringify(p.was)}\n    now: ${JSON.stringify(p.now)}`);
      if (added.length) console.log(`new URLs (not a failure): ${added.join(", ")}`);
      console.log(`parity: ${problems.length} difference(s) outside docs/migration/parity-exceptions.json`);
    }
    process.exit(problems.length ? 1 : 0);
  }
  console.error("usage: inventory.mjs crawl <base-url> [--out f] [--max n] | compare <old.json> <new.json> [--json]");
  process.exit(2);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
