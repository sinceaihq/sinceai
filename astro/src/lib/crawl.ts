/**
 * robots.txt and sitemap.xml for the Astro site, from the SAME sources as the Next.js site
 * (app/robots.ts, app/sitemap.ts), serialised the way Next.js serialises them — so the two sites can
 * never publish different crawler rules or page lists (#142, #144).
 */
import nextRobots from "../../../app/robots";
import nextSitemap from "../../../app/sitemap";
import { i18n } from "./i18n";
import { renderSitemap, type SitemapEntry } from "./i18n-core";

// The shapes of Next.js MetadataRoute.Robots / MetadataRoute.Sitemap that these files use. Declared
// here because Next.js is not an Astro dependency (its types do not resolve from astro/).
type OneOrMany<T> = T | T[];
interface RobotsRule {
  userAgent?: OneOrMany<string>;
  allow?: OneOrMany<string>;
  disallow?: OneOrMany<string>;
  crawlDelay?: number;
}
interface Robots {
  rules: OneOrMany<RobotsRule>;
  sitemap?: OneOrMany<string>;
  host?: string;
}
const robots = nextRobots as unknown as () => Robots;
const sitemap = nextSitemap as unknown as () => SitemapEntry[];

export function robotsTxt(): string {
  const r = robots();
  const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
  const lines: string[] = [];
  for (const rule of rules) {
    for (const ua of ([] as string[]).concat(rule.userAgent ?? "*")) lines.push(`User-Agent: ${ua}`);
    for (const a of ([] as string[]).concat(rule.allow ?? [])) lines.push(`Allow: ${a}`);
    for (const d of ([] as string[]).concat(rule.disallow ?? [])) lines.push(`Disallow: ${d}`);
    if (rule.crawlDelay !== undefined) lines.push(`Crawl-delay: ${rule.crawlDelay}`);
    lines.push("");
  }
  if (r.host) lines.push(`Host: ${r.host}`);
  for (const s of ([] as string[]).concat(r.sitemap ?? [])) lines.push(`Sitemap: ${s}`);
  return `${lines.join("\n")}\n`;
}

/**
 * The English pages from app/sitemap.ts plus their published (reviewed) translations, each with its
 * alternates (#149, src/lib/i18n-core.ts). Draft translations are never listed. The xhtml namespace is
 * declared only when some entry has alternates, so until a translation is reviewed the file is the one
 * the Next.js site serves.
 */
export function sitemapXml(): string {
  return renderSitemap(i18n.sitemap(sitemap()));
}
