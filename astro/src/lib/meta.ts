/**
 * Page metadata, rendered by BaseLayout. Mirrors how the Next.js site resolves metadata: root
 * defaults (app/layout.tsx) apply to every page, and a page that sets its own `og` or `twitter`
 * object replaces the root one entirely (Next.js does not merge them).
 */
import { OG_IMAGE } from "../../../lib/og";

export const DEFAULT_OG_IMAGE = OG_IMAGE;

export interface OgImage {
  url: string;
  width: number;
  height: number;
  alt: string;
}

export interface PageMeta {
  title: string;
  description: string;
  canonical: string;
  /** Defaults to "index, follow". */
  robots?: string;
  googlebot?: string;
  /** Replaces the root keywords (Next.js semantics). */
  keywords?: readonly string[];
  /**
   * Next.js replaces the root openGraph object with a page's own, so og:locale appears only where a
   * page sets `locale` (the legal pages, /press, /events and the blog do; the others do not).
   */
  og?: { title?: string; description?: string; url?: string; type?: string; image?: OgImage; locale?: string };
  twitter?: { card?: "summary" | "summary_large_image"; title?: string; description?: string; site?: string; creator?: string };
  /** Replaces the root author (Next.js `authors`): <meta name="author"> and <link rel="author">. */
  author?: { name: string; url?: string };
  /** An RSS feed for this page (Next.js `alternates.types["application/rss+xml"]`). */
  rss?: string;
  /** Article Open Graph fields (Next.js `openGraph` with `type: "article"`). */
  article?: { publishedTime: string; modifiedTime?: string; authors: readonly string[]; tags: readonly string[] };
  /** Extra <meta name> tags (Next.js `other`), e.g. article:section. */
  other?: Record<string, string>;
}

/** Root-level metadata every page carries (app/layout.tsx `metadata`). */
export const ROOT_META = {
  author: "Since AI",
  creator: "Since AI",
  publisher: "Since AI",
  category: "technology",
  keywords: [
    "AI community global",
    "AI hackathon global",
    "Global AI ecosystem",
    "applied AI",
    "AI builders",
    "Finland AI",
    "AI hackathon 2026",
    "Since AI",
  ],
  twitter: { card: "summary_large_image", site: "@sinceaihq", creator: "@sinceaihq" },
  /** Root `robots` (with googleBot): what a page that sets no robots of its own renders. */
  robots: "index, follow",
  /** The root robots.googleBot. Next.js drops it on pages that set their own `robots`. */
  googlebot: "index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1",
} as const;

/**
 * The subset of Next.js `Metadata` the site uses, so a ported page can keep its
 * metadata literal verbatim (astro/scripts/port-page.py generates pages that use it).
 */
export interface NextLikeMetadata {
  title: string;
  description: string;
  /** Next.js renders a string as is and joins an array with ",". */
  keywords?: readonly string[] | string;
  alternates: { canonical: string };
  robots?: { index?: boolean; follow?: boolean } | string;
  openGraph?: { title?: string; description?: string; url?: string; type?: string; images?: readonly OgImage[] | readonly { url: string; width?: number; height?: number; alt?: string }[]; siteName?: string; locale?: string };
  twitter?: { card?: "summary" | "summary_large_image"; title?: string; description?: string; images?: readonly string[]; site?: string; creator?: string };
}

/** Next.js metadata -> PageMeta, with Next's rendering rules (robots words, OG image object, og:locale only when set). */
export function fromNextMetadata(m: NextLikeMetadata): PageMeta {
  const robots =
    typeof m.robots === "string"
      ? m.robots
      : m.robots
        ? [m.robots.index === false ? "noindex" : "index", m.robots.follow === false ? "nofollow" : "follow"].join(", ")
        : undefined;
  const img = m.openGraph?.images?.[0];
  // No robots of its own: the root robots apply, googlebot included (Next.js merges top-level keys).
  return {
    title: m.title,
    description: m.description,
    canonical: m.alternates.canonical,
    keywords: typeof m.keywords === "string" ? [m.keywords] : m.keywords,
    robots: robots ?? ROOT_META.robots,
    googlebot: robots ? undefined : ROOT_META.googlebot,
    og: m.openGraph
      ? {
          title: m.openGraph.title,
          description: m.openGraph.description,
          url: m.openGraph.url,
          type: m.openGraph.type,
          image: img ? { ...DEFAULT_OG_IMAGE, ...img } : undefined,
          locale: m.openGraph.locale,
        }
      : undefined,
    twitter: m.twitter ? { card: m.twitter.card, title: m.twitter.title, description: m.twitter.description, site: m.twitter.site, creator: m.twitter.creator } : undefined,
  };
}
