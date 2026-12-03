/** /robots.txt from app/robots.ts, as the Next.js site serves it (src/lib/crawl.ts). */
import { robotsTxt } from "../lib/crawl";

export const GET = () => new Response(robotsTxt());
