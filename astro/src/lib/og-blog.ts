/**
 * Blog share images (#142): what app/api/og/blog/route.tsx draws, as data. The Next.js site renders
 * the card on every request; here every card is rendered once at build time (scripts/og-blog-images.mjs,
 * called from astro.config.ts) into dist/client/_og/, and /api/og/blog?slug=… (src/pages/api/og/blog.ts)
 * answers with the prebuilt file. The set of posts is static (lib/blog.ts), so nothing is lost.
 *
 * No dependencies beyond lib/blog.ts: the endpoint imports this on both hosts, and the tests import it
 * with Node's type stripping (hence the explicit .ts extension).
 */
import { BLOG_CATEGORIES, blogPosts, type BlogPost } from "../../../lib/blog.ts";

export const OG_BLOG_WIDTH = 1200;
export const OG_BLOG_HEIGHT = 630;

/** Where the prebuilt PNGs live under dist/client (and so, publicly, under the site root). */
export const OG_BLOG_DIR = "/_og/blog";
/** The card without a post ("Since AI Blog"): no slug, or one the blog does not have. */
export const OG_BLOG_GENERIC = "/_og/blog.png";

export interface OgBlogCard {
  /** Path of the PNG under dist/client. */
  asset: string;
  category: string;
  title: string;
  /** Bottom-right text: the reading time, or "Since AI" on the generic card. */
  meta: string;
}

/** The texts of the Next.js card (route.tsx), for a post or for the generic card. */
export function ogBlogCard(post?: BlogPost): OgBlogCard {
  return {
    asset: post ? `${OG_BLOG_DIR}/${post.slug}.png` : OG_BLOG_GENERIC,
    category: post ? BLOG_CATEGORIES[post.category].label : "AI Builders Community",
    title: post?.title ?? "Since AI Blog",
    meta: post?.readingTime ? `${post.readingTime} min read` : "Since AI",
  };
}

/** Every card the build renders: the generic one and one per post. */
export function ogBlogCards(): OgBlogCard[] {
  return [ogBlogCard(), ...blogPosts.map((post) => ogBlogCard(post))];
}

/** Allowlist: the query value only ever selects one of these paths, never builds one. */
const ASSETS = new Map(blogPosts.map((post) => [post.slug, ogBlogCard(post).asset]));

/**
 * The prebuilt PNG for `?slug=`: the post's card for a known slug, otherwise the generic card — as
 * the Next.js route does (getPostBySlug → undefined → "Since AI Blog"). The value is compared with the
 * known slugs and never becomes part of a path, so `../`, encoded or not, cannot escape.
 */
export function ogBlogAsset(slug: string | null | undefined): string {
  return (slug != null && ASSETS.get(slug)) || OG_BLOG_GENERIC;
}
