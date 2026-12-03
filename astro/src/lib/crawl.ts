/**
 * robots.txt and sitemap.xml for the Astro site, from the SAME sources as the Next.js site
 * (app/robots.ts, app/sitemap.ts), serialised the way Next.js serialises them — so the two sites can
 * never publish different crawler rules or page lists (#142, #144).
 */
import nextRobots from "../../../app/robots";
import nextSitemap from "../../../app/sitemap";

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
interface SitemapEntry {
  url: string;
  lastModified?: string | Date;
  changeFrequency?: string;
  priority?: number;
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

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function sitemapXml(): string {
  const urls = sitemap().map((u) => {
    const parts = [`<loc>${xml(u.url)}</loc>`];
    if (u.lastModified) parts.push(`<lastmod>${new Date(u.lastModified).toISOString()}</lastmod>`);
    if (u.changeFrequency) parts.push(`<changefreq>${u.changeFrequency}</changefreq>`);
    if (u.priority !== undefined) parts.push(`<priority>${u.priority}</priority>`);
    return `<url>\n${parts.join("\n")}\n</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
