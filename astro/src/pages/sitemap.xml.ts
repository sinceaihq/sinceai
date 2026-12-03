/** /sitemap.xml from app/sitemap.ts, as the Next.js site serves it (src/lib/crawl.ts). */
import { sitemapXml } from "../lib/crawl";

export const GET = () => new Response(sitemapXml());
