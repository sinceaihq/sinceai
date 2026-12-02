/**
 * Port of app/api/og/blog/route.tsx: the blog's share image at the same URL, /api/og/blog?slug=<slug>
 * (the og:image and twitter:image of /blog and every post). The cards are rendered at build time
 * (src/lib/og-blog.ts, scripts/og-blog-images.mjs); this answers with the prebuilt PNG — a known slug
 * gets its post's card, anything else (no slug, unknown, `../…`) the generic "Since AI Blog" card,
 * as on the Next.js site. Not prerendered: the answer depends on the query string.
 */
import type { APIRoute } from "astro";
import { readStaticAsset } from "sinceai:static-asset";
import { ogBlogAsset } from "../../../lib/og-blog";

export const prerender = false;

export const GET: APIRoute = async ({ url, request }) => {
  const png = await readStaticAsset(ogBlogAsset(url.searchParams.get("slug")), request);
  if (!png) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  // Cache-Control and the security headers come from the HTTP contract (src/middleware.ts): the live
  // site sends the site-wide `public, max-age=0, must-revalidate` here too, not ImageResponse's own.
  return new Response(png as Uint8Array<ArrayBuffer>, { headers: { "Content-Type": "image/png", "Content-Length": String(png.byteLength) } });
};
