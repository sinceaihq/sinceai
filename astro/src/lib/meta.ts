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
  /** The root robots.googleBot. Next.js drops it on pages that set their own `robots`. */
  googlebot: "index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1",
} as const;
