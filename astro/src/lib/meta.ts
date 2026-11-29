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
  og?: { title?: string; description?: string; url?: string; type?: string; image?: OgImage };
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
} as const;
