#!/usr/bin/env node
/**
 * Portable Node server for the Astro build (#142): `npm run build:node && npm run preview:node`.
 * No dependencies beyond Node built-ins. Answers redirects, serves the prerendered files from
 * dist/client, hands everything else (on-demand pages) to Astro, and answers unknown paths with the
 * prerendered 404 page — with the same headers as Cloudflare (dist/server/http-contract.json,
 * generated from src/lib/http.ts).
 *
 * Put it behind the usual reverse proxy (TLS, compression). PORT (default 4322) and HOST
 * (default 127.0.0.1) configure the listener.
 */
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const CLIENT = path.join(DIST, "client");
const contract = JSON.parse(readFileSync(path.join(DIST, "server/http-contract.json"), "utf8"));
const { handler } = await import(path.join(DIST, "server/entry.mjs"));

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".ics": "text/calendar; charset=utf-8",
};

/** Host configuration files copied in from public/ that must never be served. */
const HIDDEN = new Set(["/_headers", "/_redirects", "/wrangler.json"]);

export function headersFor(pathname) {
  const h = { ...contract.securityHeaders };
  const { exact, prefixes, value } = contract.noindex;
  if (exact.includes(pathname) || prefixes.some((p) => pathname.startsWith(p))) h["X-Robots-Tag"] = value;
  h["Cache-Control"] = pathname.startsWith("/_astro/") ? contract.immutableCacheControl : contract.htmlCacheControl;
  return h;
}

/** The file under dist/client for a URL path: exact, or the `.html` page (build.format "file"). */
export function resolveFile(pathname) {
  if (HIDDEN.has(pathname)) return undefined;
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return undefined;
  }
  // Refuse anything that escapes dist/client (path traversal) or carries a NUL byte.
  if (decoded.includes("\0")) return undefined;
  for (const candidate of [decoded, decoded === "/" ? "/index.html" : `${decoded.replace(/\/$/, "")}.html`]) {
    const file = path.resolve(CLIENT, `.${candidate}`);
    if (file !== CLIENT && !file.startsWith(CLIENT + path.sep)) return undefined;
    if (existsSync(file) && statSync(file).isFile()) return file;
  }
  return undefined;
}

/**
 * Headers from the HTTP contract (PATH_HEADERS) for the file actually served — matched on that file,
 * not on how the URL was spelled (/blog/feed.xml/ or %2E), and never on an error page.
 */
export function fileHeaders(file, status) {
  if (status !== 200) return {};
  return contract.pathHeaders?.["/" + path.relative(CLIENT, file).split(path.sep).join("/")] ?? {};
}

function sendFile(req, res, file, status = 200) {
  res.statusCode = status;
  res.setHeader("Content-Type", TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream");
  for (const [k, v] of Object.entries(fileHeaders(file, status))) res.setHeader(k, v);
  res.setHeader("Content-Length", statSync(file).size);
  if (req.method === "HEAD") return res.end();
  createReadStream(file).pipe(res);
}

export function createSiteServer() {
  return createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    for (const [k, v] of Object.entries(headersFor(url.pathname))) res.setHeader(k, v);
    // Exact statuses (307/308) — Astro's own handler answers static-build redirects with 301.
    const redirect = contract.redirects.find((r) => r.source === url.pathname.replace(/\/$/, ""));
    if (redirect) {
      res.writeHead(redirect.status, { Location: redirect.destination });
      return res.end();
    }
    if (req.method === "GET" || req.method === "HEAD") {
      const file = resolveFile(url.pathname);
      if (file) return sendFile(req, res, file);
    }
    handler(req, res, () => {
      const notFound = path.join(CLIENT, "404.html");
      if (existsSync(notFound)) return sendFile(req, res, notFound, 404);
      res.statusCode = 404;
      res.end("Not found");
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4322);
  const host = process.env.HOST ?? "127.0.0.1";
  createSiteServer().listen(port, host, () => console.log(`sinceai.ai (Astro, Node) on http://${host}:${port}`));
}
