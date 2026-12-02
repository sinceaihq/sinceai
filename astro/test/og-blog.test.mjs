// Blog share images (/api/og/blog?slug=…, port of app/api/og/blog/route.tsx). The slug mapping needs
// no build; the files and the endpoint are checked on the Node build (`npm run build:node` first).
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { blogPosts } from "../../lib/blog.ts";
import { OG_BLOG_GENERIC, ogBlogAsset, ogBlogCard, ogBlogCards } from "../src/lib/og-blog.ts";

const CLIENT = new URL("../dist/client/", import.meta.url);
const built = (asset) => new URL(`.${asset}`, CLIENT);

/** Width and height from a PNG's IHDR chunk. */
function pngSize(buf) {
  assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "PNG signature");
  assert.equal(buf.toString("latin1", 12, 16), "IHDR");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const TRAVERSAL = ["../../server/node.mjs", "..%2F..%2Fpackage.json", "/etc/passwd", "../blog", "how-to-win-an-ai-hackathon/../../x", "how-to-win-an-ai-hackathon.png", "__proto__", "constructor", "", "HOW-TO-WIN-AN-AI-HACKATHON"];

test("every post has its own card, and anything else gets the generic one", () => {
  for (const post of blogPosts) assert.equal(ogBlogAsset(post.slug), `/_og/blog/${post.slug}.png`, post.slug);
  for (const slug of [null, undefined, "no-such-post", ...TRAVERSAL]) assert.equal(ogBlogAsset(slug), OG_BLOG_GENERIC, String(slug));
  assert.equal(ogBlogCards().length, blogPosts.length + 1);
});

test("the cards carry the Next.js route's texts", () => {
  assert.deepEqual(ogBlogCard(), { asset: OG_BLOG_GENERIC, category: "AI Builders Community", title: "Since AI Blog", meta: "Since AI" });
  const post = blogPosts.find((p) => p.slug === "how-to-win-an-ai-hackathon");
  assert.deepEqual(ogBlogCard(post), {
    asset: "/_og/blog/how-to-win-an-ai-hackathon.png",
    category: "Hackathon Guides",
    title: post.title,
    meta: `${post.readingTime} min read`,
  });
});

test("the build renders every card as a 1200×630 PNG", () => {
  for (const card of ogBlogCards()) {
    assert.ok(existsSync(built(card.asset)), `${card.asset} is built`);
    assert.deepEqual(pngSize(readFileSync(built(card.asset))), { width: 1200, height: 630 }, card.asset);
  }
});

test("/api/og/blog answers with the prebuilt PNG on the Node server", async (t) => {
  const { createSiteServer } = await import("../server/node.mjs");
  // A Unix socket, not a TCP port: nothing to collide with on a shared machine.
  const dir = mkdtempSync(path.join(tmpdir(), "og-blog-"));
  const socketPath = path.join(dir, "server.sock");
  const server = createSiteServer();
  await new Promise((resolve) => server.listen(socketPath, resolve));
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const get = (url, method = "GET") =>
    new Promise((resolve, reject) => {
      request({ socketPath, path: url, method }, (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      })
        .on("error", reject)
        .end();
    });

  const generic = readFileSync(built(OG_BLOG_GENERIC));
  for (const post of blogPosts) {
    const res = await get(`/api/og/blog?slug=${post.slug}`);
    assert.equal(res.status, 200, post.slug);
    assert.equal(res.headers["content-type"], "image/png");
    assert.equal(res.headers["cache-control"], "public, max-age=0, must-revalidate");
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.deepEqual(res.body, readFileSync(built(`/_og/blog/${post.slug}.png`)), post.slug);
    assert.deepEqual(pngSize(res.body), { width: 1200, height: 630 });
  }
  for (const query of ["", "?slug=", "?slug=no-such-post", ...TRAVERSAL.map((s) => `?slug=${encodeURIComponent(s)}`), "?slug=../../server/node.mjs", "?slug=%2e%2e%2f%2e%2e%2fpackage.json", "?slug=a%00b"]) {
    const res = await get(`/api/og/blog${query}`);
    assert.equal(res.status, 200, query);
    assert.equal(res.headers["content-type"], "image/png", query);
    assert.deepEqual(res.body, generic, `${query} → the generic card`);
  }
  const head = await get("/api/og/blog?slug=how-to-win-an-ai-hackathon", "HEAD");
  assert.equal(head.status, 200);
  assert.equal(head.headers["content-type"], "image/png");
});
