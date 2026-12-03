import { defineMiddleware } from "astro:middleware";
import { headersFor } from "./lib/http";

/**
 * On-demand (SSR) responses get the same headers as prerendered files (src/lib/http.ts); prerendered
 * files get them from the host: Cloudflare's generated `_headers`, or server/node.mjs.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  if (context.isPrerendered) return response;
  // A copy: responses fetched from the asset store (e.g. the prerendered 404 page) have immutable headers.
  const out = new Response(response.body, response);
  for (const [k, v] of Object.entries(headersFor(context.url.pathname))) {
    if (!out.headers.has(k)) out.headers.set(k, v);
  }
  return out;
});
